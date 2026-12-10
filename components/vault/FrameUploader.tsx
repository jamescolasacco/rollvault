"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Lock, RotateCw, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { fastTransition, transition } from "@/lib/motion";
import { toast } from "@/components/ui/Toast";
import { Tooltip } from "@/components/ui/Tooltip";

/** How many files are in flight at once. */
const CONCURRENCY = 3;

/**
 * Natural filename order, so scan_2 sorts before scan_10. Lab scans are
 * numbered, and neither a file picker nor a Finder drag promises any order.
 */
const byFilename = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

type Status = "queued" | "uploading" | "done" | "error";

interface QueueItem {
  localId: string;
  file: File;
  previewUrl: string;
  status: Status;
  progress: number;
  /** The roll position this file was given when it was queued. */
  orderIndex: number;
  error?: string;
}

/**
 * Frame uploader.
 *
 * The previous flow posted every file in one request behind a single
 * indeterminate spinner: up to fifty files at 20MB each with no progress, and
 * one unreadable file failed all fifty. Each file is now its own request, so
 * progress is real (XHR reports upload events; fetch cannot) and a failure is
 * isolated and retryable.
 *
 * Files go up several at a time, so they finish in whatever order their size
 * and the network decide. Each one is therefore given its roll position when
 * it is queued, and the server stores it there rather than wherever the
 * frame happened to land.
 */
export function FrameUploader({
  rollId,
  nextOrderIndex,
  onUploaded,
  onActiveChange,
  disabled = false,
  disabledMessage,
}: {
  rollId: string;
  /** One past the highest orderIndex the roll currently has. */
  nextOrderIndex: number;
  onUploaded: (photo: unknown) => void;
  /** True while any file is queued or uploading. */
  onActiveChange?: (active: boolean) => void;
  disabled?: boolean;
  disabledMessage?: string;
}) {
  const [queue, setQueue] = React.useState<QueueItem[]>([]);
  const [dragging, setDragging] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Positions already handed to batches still in flight. A second drop made
  // before the first finishes starts after the first's frames, not on top of
  // them: the roll's own frame list doesn't include those frames yet.
  const reservedUntil = React.useRef(0);

  const active = queue.some(
    (item) => item.status === "queued" || item.status === "uploading"
  );
  React.useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  const previews = React.useRef(new Set<string>());
  React.useEffect(() => {
    const urls = previews.current;
    return () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      urls.clear();
    };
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

  const uploadOne = React.useCallback(
    (item: QueueItem) =>
      new Promise<boolean>((resolve) => {
        const body = new FormData();
        body.append("rollId", rollId);
        body.append("orderIndex", String(item.orderIndex));
        body.append("file", item.file);

        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload");

        xhr.upload.addEventListener("progress", (event) => {
          if (!event.lengthComputable) return;
          update(item.localId, {
            status: "uploading",
            // Held just under 100 until the server responds: the bytes being
            // sent is not the same as the frame being processed and stored.
            progress: Math.min(97, Math.round((event.loaded / event.total) * 100)),
          });
        });

        xhr.addEventListener("load", () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const data = JSON.parse(xhr.responseText);
              update(item.localId, { status: "done", progress: 100 });
              onUploaded(data.photo);
              resolve(true);
              return;
            } catch {
              update(item.localId, {
                status: "error",
                error: "Unreadable server response.",
              });
            }
          } else {
            let message = "Upload failed.";
            try {
              message = JSON.parse(xhr.responseText).error || message;
            } catch {
              /* keep the default */
            }
            update(item.localId, { status: "error", error: message });
          }
          resolve(false);
        });

        xhr.addEventListener("error", () => {
          update(item.localId, {
            status: "error",
            error: "Network error.",
          });
          resolve(false);
        });

        update(item.localId, { status: "uploading", progress: 0 });
        xhr.send(body);
      }),
    [rollId, onUploaded, update]
  );

  /** Simple bounded worker pool over a fixed list. */
  const runQueue = React.useCallback(
    async (items: QueueItem[]) => {
      let cursor = 0;
      const completed = new Set<string>();
      const workers = Array.from(
        { length: Math.min(CONCURRENCY, items.length) },
        async () => {
          while (cursor < items.length) {
            const item = items[cursor];
            cursor += 1;
            if (await uploadOne(item)) {
              completed.add(item.localId);
              URL.revokeObjectURL(item.previewUrl);
              previews.current.delete(item.previewUrl);
            }
          }
        }
      );

      await Promise.all(workers);

      setQueue(current => current.filter(item => !completed.has(item.localId)));
      const failures = items.length - completed.size;

      if (failures === 0) {
        toast.success(
          `${items.length} ${items.length === 1 ? "frame" : "frames"} developed`
        );
      } else {
        toast.error(
          `${failures} of ${items.length} ${failures === 1 ? "frame" : "frames"} failed`,
          { description: "Retry them individually below." }
        );
      }
    },
    [uploadOne]
  );


  const accept = React.useCallback(
    (files: File[]) => {
      if (disabled) return;

      const images = files.filter((file) => file.type.startsWith("image/"));
      const rejected = files.length - images.length;
      if (rejected > 0) {
        toast.error(
          `${rejected} ${rejected === 1 ? "file was" : "files were"} not an image`
        );
      }
      if (images.length === 0) return;

      images.sort((a, b) => byFilename.compare(a.name, b.name));

      // The batch takes the next run of positions after everything the roll
      // already has, in filename order.
      const base = Math.max(nextOrderIndex, reservedUntil.current);
      reservedUntil.current = base + images.length;

      const items: QueueItem[] = images.map((file, i) => ({
        localId: `${Date.now()}-${i}-${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "queued",
        progress: 0,
        orderIndex: base + i,
      }));

      items.forEach(item => previews.current.add(item.previewUrl));
      setQueue((current) => [...current, ...items]);
      void runQueue(items);
    },
    [disabled, nextOrderIndex, runQueue]
  );

  const retry = (localId: string) => {
    const item = queue.find((q) => q.localId === localId);
    if (!item) return;
    update(localId, { status: "queued", progress: 0, error: undefined });
    void runQueue([item]);
  };

  const dismiss = (localId: string) => {
    const item = queue.find(q => q.localId === localId);
    if (item) {
      URL.revokeObjectURL(item.previewUrl);
      previews.current.delete(item.previewUrl);
    }
    setQueue(current => current.filter(q => q.localId !== localId));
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
          "rounded-xl border-2 border-dashed p-6 text-center transition-colors duration-[--dur-base]",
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
          accept="image/*"
          className="hidden"
          aria-label="Choose scans to upload"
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
            className="flex w-full flex-col items-center gap-3 outline-none"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft">
              <Upload className="h-5 w-5 text-accent" />
            </div>
            <div>
              <p className="font-medium text-text">Add frames</p>
              <p className="mt-1 text-sm text-text-muted">
                Drop scans here, or click to browse.
              </p>
            </div>
          </button>
        )}
      </div>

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
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.previewUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-text-muted">{item.file.name}</p>

              {item.status === "error" ? (
                <p className="mt-1 flex items-center gap-1.5 text-xs text-critical">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  {item.error}
                </p>
              ) : (
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-active">
                  <motion.div
                    className={cn(
                      "h-full rounded-full",
                      item.status === "done" ? "bg-positive" : "bg-accent"
                    )}
                    animate={{ width: `${item.progress}%` }}
                    transition={fastTransition}
                  />
                </div>
              )}
            </div>

            {item.status === "done" && (
              <Check className="h-4 w-4 shrink-0 text-positive" />
            )}

            {item.status === "error" && (
              <div className="flex shrink-0 items-center gap-1">
                <Tooltip content="Retry">
                  <button
                    type="button"
                    onClick={() => retry(item.localId)}
                    aria-label={`Retry ${item.file.name}`}
                    className="rounded p-1.5 text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
                <Tooltip content="Dismiss">
                  <button
                    type="button"
                    onClick={() => dismiss(item.localId)}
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
  );
}
