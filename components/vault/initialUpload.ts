import { v4 as uuid } from "uuid";
import { MAX_STAGED_PHOTOS, validateUploadFile } from "@/lib/uploadLimits";

export const UPLOAD_CONCURRENCY = 3;
const byFilename = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export type UploadInput = {
  file: File;
  batchId: string;
  localId: string;
  orderIndex: number;
  error?: string;
  stage?: {
    dateTaken?: string | null;
    done: Promise<boolean>;
    progress: number;
    ready: boolean;
    report?: (progress: number) => void;
  };
};

// Reserve positions before starting any work. The editor keeps the gaps for
// slower files even when later ones are already visible on the new roll.
export function uploadInputs(files: File[], start = 0, batchId = uuid()): UploadInput[] {
  return [...files].sort((a, b) => byFilename.compare(a.name, b.name)).map(file => {
    const error = validateUploadFile(file) ?? undefined;
    return { file, batchId, localId: uuid(), orderIndex: error ? -1 : start++, error };
  });
}

export function discardBatch(batchId: string) {
  // Closing the tab can interrupt cleanup. The server expires leftovers too.
  void fetch(`/api/upload/stage?batchId=${batchId}`, { method: "DELETE", keepalive: true })
    .catch(() => {});
}

function send(item: UploadInput, signal: AbortSignal) {
  return new Promise<boolean>((resolve) => {
    const body = new FormData();
    body.set("batchId", item.batchId);
    body.set("uploadId", item.localId);
    body.set("file", item.file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload/stage");
    xhr.timeout = 5 * 60 * 1000;
    xhr.responseType = "json";
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.upload.onprogress = event => {
      if (!item.stage || !event.lengthComputable) return;
      item.stage.progress = Math.min(97, Math.round(event.loaded / event.total * 100));
      item.stage.report?.(item.stage.progress);
    };
    xhr.onloadend = () => {
      signal.removeEventListener("abort", abort);
      const ready = xhr.status === 200 && xhr.response?.staged === true;
      if (ready && item.stage) item.stage.dateTaken = xhr.response.dateTaken ?? null;
      resolve(ready);
    };
    xhr.send(body);
  }).catch(() => false);
}

type Handoff = { batchId: string; items: UploadInput[] };
const pending = new Map<string, Handoff & { timer: number }>();

export function startInitialUpload(
  files: File[],
  onReady: (dateTaken: string | null) => void,
  onSettled?: () => void,
) {
  const batchId = uuid();
  const items = uploadInputs(files, 0, batchId);
  const controller = new AbortController();
  let handedOff = false;
  let cursor = 0;

  async function worker() {
    while (!controller.signal.aborted && !handedOff && cursor < items.length && cursor < MAX_STAGED_PHOTOS) {
      const item = items[cursor++];
      if (item.error) continue;
      const done = send(item, controller.signal);
      item.stage = { done, ready: false, progress: 0 };
      item.stage.ready = await done;
      if (controller.signal.aborted || handedOff) return;
      // Let the normal editor queue handle an unavailable staging endpoint,
      // quota errors and retries instead of repeatedly sending the whole batch.
      if (!item.stage.ready) {
        item.stage = undefined;
        return;
      }
      onReady(item.stage.dateTaken ?? null);
    }
  }
  // Unsupported files and failed requests never become ready here. Say when
  // early uploading has stopped so the count does not look stuck.
  void Promise.all(Array.from({ length: UPLOAD_CONCURRENCY }, worker)).then(() => {
    if (!controller.signal.aborted && !handedOff) onSettled?.();
  });

  return {
    writeTo(form: FormData) {
      // Only small references cross the server action. Keep the originals
      // available in this tab until each file has a confirmed photo record.
      const ready = items.filter(item => item.stage?.ready)
        .map(({ localId, orderIndex }) => ({ uploadId: localId, orderIndex }));
      form.set("batchId", batchId);
      form.set("ready", JSON.stringify(ready));
    },
    handOff(rollId: string, attached: string[]) {
      handedOff = true;
      const saved = new Set(attached);
      const remaining = items.filter(item => !saved.has(item.localId));
      if (!remaining.length) return;
      // Adopt requests already in flight before starting fresh uploads.
      const active = remaining.filter(item => item.stage && !item.stage.ready);
      const rest = remaining.filter(item => !item.stage || item.stage.ready);
      const timer = window.setTimeout(() => {
        if (pending.get(rollId)?.batchId !== batchId) return;
        pending.delete(rollId);
        controller.abort();
        discardBatch(batchId);
      }, 120_000);
      pending.set(rollId, { batchId, items: [...active, ...rest], timer });
    },
    cancel() {
      if (handedOff || controller.signal.aborted) return;
      controller.abort();
      discardBatch(batchId);
    },
  };
}

export function takeInitialUpload(rollId: string) {
  const batch = pending.get(rollId);
  if (batch) clearTimeout(batch.timer);
  pending.delete(rollId);
  return batch;
}
