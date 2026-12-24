import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import sharp from "sharp";
import { setupDatabase } from "./database";

test("a transparent avatar gets a white background instead of black", async (t) => {
  await setupDatabase(t);
  const load = createRequire(import.meta.url);
  t.mock.method(load("next-auth/next"), "getServerSession", async () =>
    ({ user: { id: "owner", emailVerified: true } }));
  const { prisma } = await import("../lib/prisma");
  try {
    await prisma.user.create({ data: {
      id: "owner", username: "owner", email: "owner@example.com", password: "stub", emailVerified: true,
    } });
    const { POST } = await import("../app/api/user/avatar/route");
    const png = await sharp({ create: { width: 400, height: 400, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .png().toBuffer();
    const body = new FormData();
    body.set("file", new File([new Uint8Array(png)], "avatar.png", { type: "image/png" }));
    const response = await POST(new Request("http://localhost", { method: "POST", body }));
    assert.equal(response.status, 200);
    const { user } = await response.json();
    const pixels = await sharp(Buffer.from(user.avatar.split(",")[1], "base64")).raw().toBuffer();
    assert.deepEqual([...pixels.subarray(0, 3)], [255, 255, 255]);
  } finally {
    await prisma.$disconnect();
  }
});
