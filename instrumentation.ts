export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { pruneExpiredUnverifiedAccounts } = await import("./lib/accountLifecycle");
  const state = globalThis as typeof globalThis & { signupSweep?: NodeJS.Timeout };
  if (state.signupSweep) return;
  state.signupSweep = setInterval(() => {
    void pruneExpiredUnverifiedAccounts().catch(() => console.error("Could not clean up expired signups."));
  }, 60_000);
  state.signupSweep.unref();
}
