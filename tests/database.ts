import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { TestContext } from "node:test";
import { promisify } from "node:util";

// Each node:test file runs in a separate process. Call once per file and
// dynamically import application modules afterwards so Prisma sees only this DB.
export async function setupDatabase(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), "rollvault-test-"));
  const env = {
    DATABASE_URL: `file:${join(dir, "test.db")}`,
    NEXTAUTH_SECRET: randomBytes(32).toString("hex"),
    APP_BASE_URL: "http://localhost:3012",
    NEXTAUTH_URL: "http://localhost:3012",
    RESEND_API_KEY: "",
    EMAIL_FROM: "",
  };
  const previous = { ...process.env };
  Object.assign(process.env, env);
  t.after(async () => {
    for (const name of Object.keys(env)) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
    await rm(dir, { recursive: true, force: true });
  });

  await copyFile("prisma/schema.prisma", join(dir, "schema.prisma"));
  await promisify(execFile)(process.execPath, [
    resolve("node_modules/prisma/build/index.js"),
    "db", "push", "--schema", "schema.prisma", "--skip-generate",
  ], { cwd: dir, env: { ...process.env, CHECKPOINT_DISABLE: "1" } });
  return dir;
}
