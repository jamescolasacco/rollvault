// Keep the original File objects in this tab for the transition into the
// editor. Never serialize the photos through a server action or storage.
let pending: { rollId: string; files: File[] } | undefined;

export function queueInitialUpload(rollId: string, files: File[]) {
  pending = { rollId, files };
  window.setTimeout(() => {
    if (pending?.rollId === rollId) pending = undefined;
  }, 120_000);
}

export function takeInitialUpload(rollId: string) {
  if (pending?.rollId !== rollId) return [];
  const { files } = pending;
  pending = undefined;
  return files;
}
