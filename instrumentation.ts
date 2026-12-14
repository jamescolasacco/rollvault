export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { pruneExpiredUnverifiedAccounts } = await import("./lib/accountLifecycle");
  const { sweepStagedImages } = await import("./lib/stagedImages");
  const state = globalThis as typeof globalThis & { signupSweep?: NodeJS.Timeout };
  if (state.signupSweep) return;
  let nextUploadSweep = 0;
  state.signupSweep = setInterval(() => {
    void pruneExpiredUnverifiedAccounts().catch(() => console.error("Could not clean up expired signups."));
    if (Date.now() >= nextUploadSweep) {
      nextUploadSweep = Infinity;
      void sweepStagedImages()
        .catch(() => console.error("Could not clean up expired uploads."))
        .finally(() => { nextUploadSweep = Date.now() + 5 * 60_000; });
    }
  }, 60_000);
  state.signupSweep.unref();
}
