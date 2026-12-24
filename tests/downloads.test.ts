import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { setupDatabase } from "./database";

const params = (id: string) => ({ params: Promise.resolve({ id }) });
function form(fields: Record<string, string | File>) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  return body;
}
const request = (fields: Record<string, string | File>) =>
  new Request("http://localhost", { method: "POST", body: form(fields) });

test("full-resolution JPGs are private until their roll allows downloads", async (t) => {
  const project = process.cwd();
  const dir = await setupDatabase(t);
  const load = createRequire(import.meta.url);
  let userId = "owner";
  t.mock.method(load("next-auth/next"), "getServerSession", async () =>
    userId ? { user: { id: userId, emailVerified: true } } : null);
  t.mock.method(load("next/cache"), "revalidatePath", () => {});
  const { prisma } = await import("../lib/prisma");
  try {
    process.chdir(dir);
    const { UPLOAD_DIR } = await import("../lib/images");
    assert.equal(UPLOAD_DIR, resolve("public/uploads"));
    const { POST: upload } = await import("../app/api/upload/route");
    const { POST: stage } = await import("../app/api/upload/stage/route");
    const { createRollWithPhotos } = await import("../app/actions/roll");
    const { PATCH: save, DELETE: deleteRoll } = await import("../app/api/rolls/[id]/route");
    const { GET } = await import("../app/api/photos/[id]/download/route");
    const { DELETE: deletePhoto } = await import("../app/api/photos/[id]/route");
    const download = (id: string) => GET(new Request("http://localhost/api/photos/" + id + "/download"), params(id));
    await prisma.user.create({ data: {
      id: userId, username: userId, email: "owner@example.com", password: "stub", emailVerified: true,
    } });
    const roll = await prisma.roll.create({ data: { userId, title: "Dusk", isDigital: true, showPhotoDetails: false } });
    const patch = (data: object, id = roll.id) => save(new Request("http://localhost", {
      method: "PATCH", body: JSON.stringify(data),
    }), params(id));
    const image = (background: string) => sharp({ create: { width: 3000, height: 500, channels: 3, background } });
    const bytes = await image("teal").withExif({ IFD0: { Artist: "Owner" } }).jpeg().toBuffer();
    const file = new File([new Uint8Array(bytes)], "frame.jpg", { type: "image/jpeg" });
    const originals = () => readdir(".originals").catch(error => {
      if (error.code !== "ENOENT") throw error;
      return [];
    });

    await t.test("a saved link respects the current permission on every request", async () => {
      assert.equal(roll.downloadsSupported, true);
      assert.equal(roll.allowDownloads, false);
      const input = { rollId: roll.id, uploadId: randomUUID(), file };
      const { photo } = await (await upload(request(input))).json();
      assert.equal(photo.hasOriginal, true);
      assert.equal("originalKey" in photo, false);
      assert.equal(photo.width, 2400);
      assert.equal((await upload(request(input))).status, 200);
      assert.equal((await originals()).length, 1);
      assert.ok((await readdir(UPLOAD_DIR)).every(name => name.endsWith(".webp")));
      assert.equal((await download(photo.id)).status, 404);
      assert.equal((await patch({ allowDownloads: "true" })).status, 400);
      userId = "other";
      assert.equal((await patch({ allowDownloads: true })).status, 404);
      userId = "owner";
      assert.ok((await patch({ allowDownloads: true, previousAllowDownloads: false })).ok);
      userId = "";
      const response = await download(photo.id);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("content-type"), "image/jpeg");
      assert.match(response.headers.get("content-disposition") ?? "", /^attachment;.*\.jpg/i);
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes);
      userId = "owner";
      assert.ok((await patch({ allowDownloads: false, previousAllowDownloads: true })).ok);
      assert.equal((await patch({ allowDownloads: true, previousAllowDownloads: true })).status, 409);
      assert.equal((await download(photo.id)).status, 404);
      assert.ok((await deletePhoto(request({}), params(photo.id))).ok);
      assert.deepEqual(await originals(), []);
    });

    await t.test("an opted-in staged roll keeps JPEG bytes and converts other formats at full resolution", async () => {
      const batchId = randomUUID();
      const ready = [0, 1].map(orderIndex => ({ uploadId: randomUUID(), orderIndex }));
      const png = new File([new Uint8Array(await image("blue").png().toBuffer())], "blue.png", { type: "image/png" });
      for (const { uploadId, orderIndex } of ready) {
        assert.ok((await stage(request({ batchId, uploadId, file: [file, png][orderIndex] }))).ok);
      }
      assert.deepEqual(await originals(), []);
      const fields = { batchId, ready: JSON.stringify(ready), title: "Film", allowDownloads: "true" };
      const result = await createRollWithPhotos(form(fields));
      assert.ok("id" in result && result.id);
      const created = await prisma.roll.findUniqueOrThrow({ where: { id: result.id } });
      assert.ok(created.downloadsSupported && created.allowDownloads);
      const [a, b] = await prisma.photo.findMany({ where: { rollId: result.id }, orderBy: { orderIndex: "asc" } });
      assert.deepEqual(Buffer.from(await (await download(a.id)).arrayBuffer()), bytes);
      const info = await sharp(Buffer.from(await (await download(b.id)).arrayBuffer())).metadata();
      assert.deepEqual([info.format, info.width, info.height], ["jpeg", 3000, 500]);
      // Even an old, previously opted-in roll with a real file must reject saved links.
      await prisma.roll.update({ where: { id: result.id }, data: { downloadsSupported: false } });
      assert.equal((await download(a.id)).status, 404);
      assert.ok((await deleteRoll(request({}), params(result.id))).ok);
      assert.deepEqual(await originals(), []);
      assert.equal((await download(a.id)).status, 404);
    });

    await t.test("a filename uses the frame number shown in the viewer after an earlier frame is deleted", async () => {
      const { id } = await prisma.roll.create({ data: { userId, title: "Gaps", allowDownloads: true } });
      const ids: string[] = [];
      for (let i = 0; i < 3; i++) {
        const { photo } = await (await upload(request({ rollId: id, uploadId: randomUUID(), file }))).json();
        ids.push(photo.id);
      }
      const name = async (photo: string) => {
        const response = await download(photo);
        await response.arrayBuffer();
        return response.headers.get("content-disposition");
      };
      assert.equal(await name(ids[2]), 'attachment; filename="Gaps-03.jpg"');
      assert.ok((await deletePhoto(request({}), params(ids[0]))).ok);
      assert.equal(await name(ids[1]), 'attachment; filename="Gaps-01.jpg"');
      assert.equal(await name(ids[2]), 'attachment; filename="Gaps-02.jpg"');
      assert.ok((await deleteRoll(request({}), params(id))).ok);
    });

    await t.test("older rolls stay editable but cannot opt into downloads", async () => {
      const { id } = await prisma.roll.create({ data: { userId, title: "Old", downloadsSupported: false } });
      assert.equal((await patch({ allowDownloads: true }, id)).status, 400);
      assert.equal((await patch({ downloadsSupported: true, allowDownloads: true }, id)).status, 400);
      assert.ok((await patch({ title: "Revised" }, id)).ok);
      const updated = await prisma.roll.findUniqueOrThrow({ where: { id } });
      assert.equal(updated.title, "Revised");
      assert.equal(updated.downloadsSupported, false);
      assert.equal(updated.allowDownloads, false);
    });

    await t.test("direct and staged uploads to older rolls keep only preview files", async () => {
      const { id: rollId } = await prisma.roll.create({ data: {
        userId, title: "Older collection", isDigital: true, downloadsSupported: false,
      } });
      const batchId = randomUUID();
      const uploadId = randomUUID();
      assert.ok((await stage(request({ batchId, uploadId, file }))).ok);
      for (const req of [request({ rollId, file }), request({ rollId, batchId, uploadId })]) {
        const response = await upload(req);
        assert.equal(response.status, 200);
        const { photo } = await response.json();
        assert.equal(photo.hasOriginal, false);
        assert.equal((await download(photo.id)).status, 404);
      }
      const photos = await prisma.photo.findMany({ where: { rollId } });
      assert.equal(photos.length, 2);
      assert.ok(photos.every(p => p.originalKey === null && p.url && p.displayUrl && p.thumbUrl));
      assert.deepEqual(await originals(), []);
      assert.ok((await readdir(UPLOAD_DIR)).every(name => name.endsWith(".webp")));
      assert.ok(!(await readdir(".staged-uploads", { recursive: true })).some(name => name.endsWith(".jpg")));
    });
  } finally {
    process.chdir(project);
    await prisma.$disconnect();
  }
});
