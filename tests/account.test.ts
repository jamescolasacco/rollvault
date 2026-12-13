import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { normalizeOneTimeCode, validatePassword } from "../lib/account";
import { setupDatabase } from "./database";

test("codes keep leading zeroes and passwords respect the UTF-8 byte limit", () => {
  assert.equal(normalizeOneTimeCode("012 345"), "012345");
  assert.equal(normalizeOneTimeCode("01-23-45"), "012345");
  assert.equal(validatePassword("é".repeat(36)), null);
  assert.match(validatePassword("é".repeat(37)) ?? "", /72 bytes/);
});

test("signup, verification, lockout expiry, recovery and email changes", async (t) => {
  await setupDatabase(t);
  process.env.RESEND_API_KEY = "test-key";
  process.env.EMAIL_FROM = "test@example.com";
  process.env.APP_BASE_URL = "https://example.com";

  const deliveries: { key: string | null; text: string }[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    deliveries.push({
      key: new Headers(init.headers).get("Idempotency-Key"),
      text: JSON.parse(String(init.body)).text,
    });
    return new Response(null, { status: deliveries.length === 1 ? 503 : 200 });
  });

  const { prisma } = await import("../lib/prisma");
  try {
    const { authOptions } = await import("../lib/auth");
    const { confirmEmailVerification } = await import("../lib/accountSecurity");
    const { POST: register } = await import("../app/api/auth/register/route");
    const { POST: forgot } = await import("../app/api/auth/forgot-password/route");
    const { POST: reset } = await import("../app/api/auth/reset-password/route");
    const submit = (payload: object) => new Request("https://example.com", {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "Content-Type": "application/json" },
    });
    const identifier = "test.account";
    const password = "test password";
    const login = (extra = {}) => authOptions.providers[0].options.authorize({ identifier, password, ...extra });
    for (const handler of [register, forgot, reset]) {
      const invalid = new Request("https://example.com", { method: "POST", body: "{" });
      assert.equal((await handler(invalid)).status, 400);
    }
    const result = await register(submit({ username: identifier, email: "user@example.com", password }));
    assert.equal(result.status, 201);
    const { user } = await result.json();
    assert.equal(deliveries.length, 2);
    assert.ok(deliveries[0].key);
    assert.deepEqual(deliveries[0], deliveries[1], "email retry must use the same key and payload");

    // A user may spend more than a minute waiting for their email before signing in.
    await prisma.verificationCode.updateMany({
      where: { userId: user.id },
      data: { createdAt: new Date(Date.now() - 90_000) },
    });
    await assert.rejects(login(), /EMAIL_VERIFICATION_REQUIRED:0/);
    assert.equal(deliveries.length, 2);
    await assert.rejects(login({ resend: "1" }), /EMAIL_VERIFICATION_REQUIRED:/);
    await assert.rejects(login({ resend: "1" }), /EMAIL_VERIFICATION_REQUIRED:/);
    assert.equal(deliveries.length, 3, "only an explicit resend after cooldown should send a new code");
    const code = deliveries[2].text.match(/\b\d{6}\b/)?.[0];
    assert.ok(code);
    const outcomes = await Promise.all([
      confirmEmailVerification(user.id, code),
      confirmEmailVerification(user.id, code),
    ]);
    assert.deepEqual(outcomes.sort(), [false, true]);

    const where = { id: user.id };
    await prisma.user.update({
      where, data: { failedSignInAttempts: 5, lockoutUntil: new Date(Date.now() - 1) },
    });
    assert.equal(await login({ password: "typo" }), null);
    const account = await prisma.user.findUniqueOrThrow({ where });
    assert.equal(account.failedSignInAttempts, 1);
    assert.equal(account.lockoutUntil, null);
    assert.equal((await login()).id, user.id);

    await forgot(submit({ identifier }));
    const token = deliveries.at(-1)?.text.match(/token=([a-f0-9]{64})/)?.[1];
    assert.ok(token);
    const change = { token, password: "replacement password" };
    assert.equal((await reset(submit(change))).status, 200);
    assert.equal((await reset(submit(change))).status, 400);
    assert.equal(await login(), null);
    assert.equal((await login({ password: change.password })).id, user.id);

    const nextAuth = createRequire(import.meta.url)("next-auth/next") as typeof import("next-auth/next");
    t.mock.method(nextAuth, "getServerSession", async () => ({
      user: { id: user.id, emailVerified: true },
    }));
    const { PATCH } = await import("../app/api/user/route");
    const { GET, POST } = await import("../app/api/auth/email-change/confirm/route");
    const email = "updated@example.com";
    const endpoint = "https://example.com/api/auth/email-change/confirm";
    const update = (currentPassword: string) => PATCH(new Request("https://example.com/api/user", {
      method: "PATCH", body: JSON.stringify({ email, currentPassword }),
    }));
    assert.equal((await update(password)).status, 403);
    assert.equal((await (await update(change.password)).json()).pendingEmailChange, email);
    const confirmation = deliveries.at(-2)?.text.match(/confirm-email\?token=([a-f0-9]{64})/)?.[1];
    assert.ok(confirmation);
    // Link previews cannot consume a confirmation or change the address.
    const preview = await GET(new Request(`${endpoint}?token=${confirmation}`));
    assert.equal(preview.headers.get("location"), `https://example.com/confirm-email?token=${confirmation}`);
    assert.equal((await prisma.user.findUniqueOrThrow({ where })).email, "user@example.com");
    const confirm = () => POST(new Request(endpoint, {
      method: "POST", body: new URLSearchParams({ token: confirmation }),
    }));
    assert.equal((await confirm()).headers.get("location"), "https://example.com/login?emailChange=success");
    assert.equal((await prisma.user.findUniqueOrThrow({ where })).email, email);
    assert.equal((await confirm()).headers.get("location"), "https://example.com/login?emailChange=invalid");
  } finally {
    await prisma.$disconnect();
  }
});
