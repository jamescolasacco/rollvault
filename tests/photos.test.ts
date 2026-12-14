import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { parseRollDetails } from "../lib/rollDetails";
import { readUploadForm } from "../lib/uploadForm";
import { validateUploadFile } from "../lib/uploadLimits";
import { setupDatabase } from "./database";

const request = (body: object) => new Request("http://localhost", {
  method: "POST",
  body: body instanceof FormData ? body : JSON.stringify(body),
});
const params = (id: string) => ({ params: Promise.resolve({ id }) });

test("roll edits preserve explicit unlisting and reject invalid dates, ISO and archive selections", () => {
  assert.deepEqual(
    parseRollDetails({ title: " Night ", iso: "400", showOnProfile: false, dateDeveloped: "2024-02-29", lab: "" }),
    { data: { title: "Night", iso: 400, showOnProfile: false, dateDeveloped: new Date("2024-02-29"), lab: null } }
  );
  for (const invalid of [
    { title: "  " }, { showOnProfile: "false" }, { dateDeveloped: "2023-02-29" },
    { iso: "400xyz" }, { iso: 1.5 }, { archiveIds: ["a", null] },
  ]) {
    assert.ok("error" in parseRollDetails(invalid));
  }
});

test("photos up to 30 MB fit in a multipart upload and one byte over is rejected", async () => {
  const photo = new File([new Uint8Array(30 * 1024 * 1024)], "scan.jpg", { type: "image/jpeg" });
  assert.equal(validateUploadFile(photo), null);

  const form = new FormData();
  form.append("rollId", randomUUID());
  form.append("file", photo);
  const parsed = await readUploadForm(request(form));
  assert.ok(parsed instanceof FormData);
  const file = parsed.get("file");
  assert.ok(file instanceof File);
  assert.equal(file.size, photo.size);

  const oversized = new File([photo, "x"], photo.name, { type: photo.type });
  assert.equal(validateUploadFile(oversized), "File must be 30MB or less.");
});

test("malformed, empty and oversized uploads are rejected, including without Content-Length", async () => {
  assert.ok(validateUploadFile(new File([], "empty.jpg", { type: "image/jpeg" })));
  const malformed = await readUploadForm(request({}));
  assert.ok(malformed instanceof Response);
  assert.equal(malformed.status, 400);
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(70_000)]), "large.jpg");
  const oversized = await readUploadForm(request(form), 1024);
  assert.ok(oversized instanceof Response);
  assert.equal(oversized.status, 413);
});

test("concurrent frames, retries, stale reorders, unlisting and legacy covers", async (t) => {
  const dir = await setupDatabase(t);
  const project = process.cwd();
  // Only the session is stubbed. Run the actual handlers, SQLite and Sharp
  // against disposable storage. Resolve modules after setting up the DB.
  const nextAuth = createRequire(import.meta.url)("next-auth/next");
  t.mock.method(nextAuth, "getServerSession", async () => ({ user: { id: "owner", emailVerified: true } }));
  const { prisma } = await import("../lib/prisma");
  try {
    process.chdir(dir);
    const { UPLOAD_DIR } = await import("../lib/images");
    assert.equal(UPLOAD_DIR, resolve("public/uploads"));
    const { POST: upload } = await import("../app/api/upload/route");
    const { PATCH: reorder } = await import("../app/api/photos/reorder/route");
    const { PATCH: caption } = await import("../app/api/photos/[id]/route");
    const { DELETE: bulk } = await import("../app/api/photos/bulk/route");
    const { DELETE: uncover } = await import("../app/api/rolls/[id]/cover/route");
    const { PATCH: save, DELETE: remove } = await import("../app/api/rolls/[id]/route");
    const { GET: serve } = await import("../app/uploads/[...path]/route");

    const userId = "owner";
    await prisma.user.create({
      data: { id: userId, email: "test@example.com", username: "test", password: "stub", emailVerified: true },
    });
    const roll = await prisma.roll.create({ data: { userId, title: "A", pinOrder: 1 } });
    const next = await prisma.roll.create({ data: { userId, title: "B", pinOrder: 2 } });
    const context = params(roll.id);
    const scan = await sharp({ create: { width: 32, height: 64, channels: 3, background: "teal" } })
      .jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const send = async (index: number, key = randomUUID(), rollId = roll.id) => {
      const form = new FormData();
      form.append("rollId", rollId);
      form.append("orderIndex", String(index));
      form.append("uploadId", key);
      form.append("file", new File([new Uint8Array(scan)], "test.jpg", { type: "image/jpeg" }));
      const response = await upload(request(form));
      assert.equal(response.status, 200);
      return (await response.json()).photo;
    };
    const key = randomUUID();
    const [second, first, retry] = await Promise.all([send(1, key), send(0), send(1, key)]);
    assert.equal(second.id, retry.id);
    assert.deepEqual([first.orderIndex, second.orderIndex], [0, 1]);
    assert.deepEqual([first.width, first.height], [64, 32]);
    assert.equal((await readdir(UPLOAD_DIR)).length, 6);
    const getFirst = () => serve(new Request("http://localhost" + first.url), {
      params: Promise.resolve({ path: [first.url.split("/").pop()] }),
    });
    const image = await getFirst();
    assert.equal(image.status, 200);
    assert.equal(image.headers.get("Content-Type"), "image/webp");
    assert.equal((await image.arrayBuffer()).byteLength, Number(image.headers.get("Content-Length")));

    const order = {
      previousOrder: [first.id, second.id],
      updates: [{ id: first.id, orderIndex: 1 }, { id: second.id, orderIndex: 0 }],
    };
    assert.equal((await reorder(request(order))).status, 200);
    assert.equal((await reorder(request(order))).status, 409);
    // Editing a caption after a reorder should affect only the pictured frame.
    const edit = (text: string) => caption(request({ caption: text }), params(first.id));
    const savedCaption = (id: string) => prisma.photo.findUniqueOrThrow({ where: { id } }).then(p => p.caption);
    assert.equal((await edit("  Boston at dusk  ")).status, 200);
    assert.equal(await savedCaption(first.id), "Boston at dusk");
    assert.equal(await savedCaption(second.id), null);
    assert.equal((await edit("x".repeat(301))).status, 400);
    assert.equal(await savedCaption(first.id), "Boston at dusk");
    assert.equal((await edit(" ")).status, 200);
    assert.equal(await savedCaption(first.id), null);
    assert.equal((await save(request({ showOnProfile: false }), context)).status, 200);
    assert.equal((await save(request({ showOnProfile: true, previousShowOnProfile: true }), context)).status, 409);
    assert.equal((await prisma.roll.findUniqueOrThrow({ where: { id: next.id } })).pinOrder, 1);

    const where = { id: roll.id };
    await prisma.roll.update({ where, data: { coverImage: first.url } });
    assert.equal((await uncover(request({}), context)).status, 200);
    assert.equal((await readdir(UPLOAD_DIR)).length, 6, "a cover can point at a live frame");
    assert.equal((await bulk(request({ ids: [first.id, "missing"] }))).status, 403);
    assert.equal(await prisma.photo.count(), 2);
    await prisma.roll.update({ where, data: { coverImage: first.url } });
    assert.equal((await bulk(request({ ids: [first.id] }))).status, 200);
    assert.equal((await getFirst()).status, 404);
    assert.equal((await prisma.roll.findUniqueOrThrow({ where })).coverImage, null);
    assert.equal((await readdir(UPLOAD_DIR)).length, 3);
    await prisma.roll.update({ where: { id: next.id }, data: { coverImage: second.thumbUrl } });
    assert.equal((await remove(request({}), context)).status, 204);
    assert.equal((await readdir(UPLOAD_DIR)).length, 3, "retain files used as another roll's cover");
    assert.equal((await uncover(request({}), params(next.id))).status, 200);
    assert.deepEqual(await readdir(UPLOAD_DIR), []);

    // Multiple dropped batches can finish together. Only the database writes
    // need to queue. A retried frame must retain the original position.
    const batch = await prisma.roll.create({ data: { userId, title: "Concurrent batch" } });
    const keys = Array.from({ length: 6 }, () => randomUUID());
    const burst = await Promise.all([...keys, ...keys].map((id, i) => send(i % keys.length, id, batch.id)));
    assert.equal(new Set(burst.map(photo => photo.id)).size, keys.length);
    assert.deepEqual(burst.map(photo => photo.orderIndex), [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5]);
    assert.equal((await readdir(UPLOAD_DIR)).length, 3 * keys.length);
  } finally {
    process.chdir(project);
    await prisma.$disconnect();
  }
});
