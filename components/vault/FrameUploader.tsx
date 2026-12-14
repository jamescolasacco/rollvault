"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, ImageOff, Lock, RotateCw, Upload, X } from "lucide-react";
import { ALLOWED_IMAGE_MIME_TYPES, MAX_FILE_SIZE_BYTES } from "@/lib/uploadLimits";
import {
  discardBatch, takeInitialUpload, uploadInputs, UPLOAD_CONCURRENCY, type UploadInput,
} from "./initialUpload";
import type { EditorPhoto } from "./FrameList";
import { cn } from "@/lib/cn";
import { fastTransition, transition } from "@/lib/motion";
import { toast } from "@/components/ui/Toast";
import { Tooltip } from "@/components/ui/Tooltip";

// A single FIFO for the whole editor. Dropping another batch or retrying a
// failure while the first batch is running must not multiply concurrency.
function createUploadPool() {
  let free = UPLOAD_CONCURRENCY;
  const waiting: Array<() => void> = [];
  return async (work: () => Promise<boolean>) => {
    if (free > 0) free -= 1;
    else await new Promise<void>((resume) => waiting.push(resume));

    try {
      return await work();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else free += 1;
    }
  };
}

type Status = "queued" | "uploading" | "error";

interface QueueItem extends UploadInput {
  previewUrl: string | null;
  status: Status;
  progress: number;
}

/**
 * Frame uploader.
 *
 * Each file gets its own request so XHR can report per-file progress and
 * users can retry individual failures without resending the whole batch.
 *
 * Files go up several at a time, so they finish in whatever order their size
 * and the network decide. Each one is therefore given its roll position when
 * it is queued, and the server stores it there rather than wherever the
 * frame happened to land.
 */
export function FrameUploader({
  rollId,
  isDigital,
  nextOrderIndex,
  onUploaded,
  onActiveChange,
  disabled = false,
  disabledMessage,
}: {
  rollId: string;
  isDigital: boolean;
  /** One past the highest orderIndex the roll currently has. */
  nextOrderIndex: number;
  onUploaded: (photo: EditorPhoto) => void;
  /** True while any file is queued or uploading. */
  onActiveChange?: (active: boolean) => void;
  disabled?: boolean;
  disabledMessage?: string;
}) {
  const router = useRouter();
  const [schedule] = React.useState(createUploadPool);
  const [queue, setQueue] = React.useState<QueueItem[]>([]);
  const [dragging, setDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Positions already handed to batches still in flight. A second drop made
  // before the first finishes starts after the first's frames, not on top of
  // them: the roll's own frame list doesn't include those frames yet.
  const reservedUntil = React.useRef(0);

  const failed = queue.filter((item) => item.status === "error");
  const retryable = failed.filter((item) => item.previewUrl !== null);
  const remaining = queue.length - failed.length;
  const active = remaining > 0;
  React.useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  React.useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);

  const previews = React.useRef(new Set<string>());
  React.useEffect(() => {
    const urls = previews.current;
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const dismiss = React.useCallback((items: QueueItem[]) => {
    const ids = new Set(items.map((item) => item.localId));
    for (const item of items) {
      if (item.previewUrl && previews.current.delete(item.previewUrl)) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
    setQueue((current) => current.filter((item) => !ids.has(item.localId)));
  }, []);

  const update = React.useCallback(
    (localId: string, patch: Partial<QueueItem>) => {
      setQueue((current) =>
        current.map((item) =>
          item.localId === localId ? { ...item, ...patch } : item
        )
      );
    },
    []
  );

  const sendOne = React.useCallback(
    (item: QueueItem, staged = false) =>
      new Promise<boolean | "expired">((resolve) => {
        const body = new FormData();
        body.append("rollId", rollId);
        // Preserve this key on retry, including when a response was lost
        // after the server had already committed the frame.
        body.append("uploadId", item.localId);
        body.append("orderIndex", String(item.orderIndex));
        // Direct uploads and retries keep the same selection as staged claims.
        body.append("batchId", item.batchId);
        if (!staged) body.append("file", item.file);

        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload");
        xhr.timeout = 5 * 60 * 1000;

        xhr.upload.addEventListener("progress", (event) => {
          if (staged || !event.lengthComputable) return;
          update(item.localId, {
            status: "uploading",
            // Held just under 100 until the server responds: the bytes being
            // sent is not the same as the frame being processed and stored.
            progress: Math.min(97, Math.round((event.loaded / event.total) * 100)),
          });
        });

        xhr.addEventListener("load", () => {
          if (staged && xhr.status === 410) {
            resolve("expired");
            return;
          }
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const photo = JSON.parse(xhr.responseText)?.photo;
              if (!photo?.id || !photo.url || !Number.isInteger(photo.orderIndex)) {
                throw new Error("Invalid frame");
              }
              onUploaded(photo);
              resolve(true);
              return;
            } catch {
              update(item.localId, {
                status: "error",
                error: "Unreadable server response.",
              });
            }
          } else {
            let message = xhr.status === 413
              ? "File too large for the server. Try a smaller scan."
              : "Upload failed.";
            try {
              message = JSON.parse(xhr.responseText).error || message;
            } catch {
              /* keep the default */
            }
            update(item.localId, { status: "error", error: message });
          }
          resolve(false);
        });

        const fail = (error: string) => {
          update(item.localId, { status: "error", error });
          resolve(false);
        };
        xhr.addEventListener("error", () => fail("Network error. Check your connection and retry."));
        xhr.addEventListener("timeout", () => fail("Upload timed out. Try again."));
        xhr.addEventListener("abort", () => fail("Upload interrupted."));

        update(item.localId, { status: "uploading", progress: staged ? 97 : 0 });
        xhr.send(body);
      }),
    [rollId, onUploaded, update]
  );

  const uploadOne = async (item: QueueItem) => {
    if (item.stage) {
      const stage = item.stage;
      stage.report = progress => update(item.localId, { status: "uploading", progress });
      stage.report(stage.progress);
      const ready = await stage.done;
      stage.report = undefined;
      if (ready) {
        const result = await sendOne(item, true);
        if (result !== "expired") return result;
      }
    }
    // A missing draft (e.g. an hour-old form) or failed transfer can
    // recover using the original File and the very same retry key.
    return await sendOne(item) === true;
  };

  const runQueue = async (items: QueueItem[]) => {
    if (!items.length) return;
    const results = await Promise.all(items.map((item) => schedule(async () => {
      try {
        if (await uploadOne(item)) {
          dismiss([item]);
          return true;
        }
      } catch {
        update(item.localId, { status: "error", error: "Couldn't start the upload." });
      }
      return false;
    })));
    const count = results.filter(Boolean).length;
    if (count > 0) {
      // Refresh private suggestions once per batch, including partial successes.
      if (isDigital) router.refresh();
      toast.success(`${count} ${count === 1 ? "frame" : "frames"} added`);
    }
  };

  const enqueue = (inputs: UploadInput[], batchId?: string) => {
    const items: QueueItem[] = inputs.map(input => {
      const previewUrl = input.error ? null : URL.createObjectURL(input.file);
      if (previewUrl) previews.current.add(previewUrl);
      reservedUntil.current = Math.max(reservedUntil.current, input.orderIndex + 1);
      return {
        ...input,
        previewUrl,
        status: input.error ? "error" : "queued",
        progress: input.stage?.progress ?? 0,
      };
    });
    setQueue((current) => [...current, ...items]);
    void runQueue(items.filter(item => item.status === "queued")).finally(() => {
      if (batchId) discardBatch(batchId);
    });
  };

  const accept = (files: File[]) => {
    if (disabled || !files.length) return;
    enqueue(uploadInputs(files, Math.max(nextOrderIndex, reservedUntil.current)));
  };

  const startInitialUpload = React.useEffectEvent(() => {
    const batch = takeInitialUpload(rollId);
    if (batch) enqueue(batch.items, batch.batchId);
  });
  React.useEffect(() => {
    if (disabled) return;
    const task = window.setTimeout(() => startInitialUpload(), 0);
    return () => window.clearTimeout(task);
  }, [rollId, disabled]);

  const retry = (items: QueueItem[]) => {
    if (disabled) return;
    const ids = new Set(items.map((item) => item.localId));
    setQueue((current) => current.map((item) => ids.has(item.localId)
      ? { ...item, status: "queued", progress: 0, error: undefined }
      : item
    ));
    void runQueue(items);
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          accept(Array.from(event.dataTransfer.files));
        }}
        className={cn(
          "rounded-xl border-2 border-dashed p-6 text-center transition-colors duration-(--dur-base)",
          disabled
            ? "border-caution/30 bg-caution-soft"
            : dragging
              ? "border-accent bg-accent-soft"
              : "border-line hover:border-line-strong hover:bg-surface-hover"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          disabled={disabled}
          accept={Array.from(ALLOWED_IMAGE_MIME_TYPES).join(",")}
          className="hidden"
          aria-label="Choose photos to upload"
          onChange={(event) => {
            accept(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />

        {disabled ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-caution-soft">
              <Lock className="h-5 w-5 text-caution" />
            </div>
            <div>
              <p className="font-medium text-text">Uploads locked</p>
              <p className="mt-1 text-sm text-text-muted">
                {disabledMessage || "Verify your email to upload frames."}
              </p>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center gap-3 rounded-lg"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft">
              <Upload className="h-5 w-5 text-accent" />
            </div>
            <div>
              <p className="font-medium text-text">{isDigital ? "Add photos" : "Add frames"}</p>
              <p className="mt-1 text-sm text-text-muted">
                {isDigital
                  ? "Drop or choose photos. Camera settings and dates are imported automatically when available."
                  : "Drop photos here or browse files."}
              </p>
              <p className="mt-1 text-xs text-text-faint">
                {MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB each · Sorted by filename
              </p>
            </div>
          </button>
        )}
      </div>

      {queue.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
          <span role="status" className="mr-auto">
            {active && `${remaining} remaining · Keep this tab open`}
            {active && failed.length > 0 && " · "}
            {failed.length > 0 && `${failed.length} failed`}
          </span>
          {retryable.length > 1 && (
            <button
              type="button"
              className="py-1.5 text-text underline underline-offset-2"
              onClick={() => retry(retryable)}
            >
              Retry all
            </button>
          )}
          {failed.length > 1 && (
            <button
              type="button"
              className="py-1.5 underline underline-offset-2"
              onClick={() => dismiss(failed)}
            >
              Dismiss failed
            </button>
          )}
        </div>
      )}

      <div className="max-h-[min(40dvh,28rem)] space-y-2 overflow-y-auto overscroll-contain">
        <AnimatePresence initial={false}>
          {queue.map((item) => (
            <motion.div
              key={item.localId}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={transition}
              className={cn(
                "flex items-center gap-3 rounded-lg border p-2.5",
                item.status === "error"
                  ? "border-critical/30 bg-critical-soft"
                  : "border-line bg-surface-raised"
              )}
            >
              {/* Local preview means the frame is visible immediately, before a
                  single byte has reached the server. */}
              <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded bg-surface-inset">
                {item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.previewUrl}
                    loading="lazy"
                    decoding="async"
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageOff className="m-auto h-full w-4 text-text-faint" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-xs text-text-muted" title={item.file.name}>
                  {item.file.name}
                </p>

                {item.status === "error" ? (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-critical">
                    <AlertCircle className="h-3 w-3 shrink-0" />
                    {item.error}
                  </p>
                ) : (
                  <div
                    role="progressbar"
                    aria-label={item.file.name}
                    aria-valuenow={item.progress}
                    aria-valuetext={item.status === "queued" ? "Queued" : item.progress === 97 ? "Processing" : `${item.progress}%`}
                    className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-active"
                  >
                    <motion.div
                      className="h-full rounded-full bg-accent"
                      animate={{ width: `${item.progress}%` }}
                      transition={fastTransition}
                    />
                  </div>
                )}
              </div>

              {item.status === "error" && (
                <div className="flex shrink-0 items-center gap-1">
                  {item.previewUrl && <Tooltip content="Retry">
                    <button
                      type="button"
                      onClick={() => retry([item])}
                      aria-label={`Retry ${item.file.name}`}
                      className="rounded p-1.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>}
                  <Tooltip content="Dismiss">
                    <button
                      type="button"
                      onClick={() => dismiss([item])}
                      aria-label={`Dismiss ${item.file.name}`}
                      className="rounded p-1.5 text-text-faint transition-colors hover:bg-surface-hover hover:text-text"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
