import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { AWAITING_FIRST_BATCH, FREE_TIER_PHOTO_LIMIT } from "../lib/uploadPolicy";
import { setupDatabase } from "./database";

function form(fields: Record<string, string | File>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

test("background uploads stay private until the owner creates a roll", async (t) => {
  const dir = await setupDatabase(t);
  const project = process.cwd();
  let userId = "owner";
  const load = createRequire(import.meta.url);
  t.mock.method(load("next-auth/next"), "getServerSession", async () =>
    userId ? { user: { id: userId, emailVerified: true } } : null);
  t.mock.method(load("next/cache"), "revalidatePath", () => {});
  const { prisma } = await import("../lib/prisma");
  try {
    // Resolve storage paths only after switching to the disposable vault.
    process.chdir(dir);
    const { UPLOAD_DIR } = await import("../lib/images");
    assert.equal(UPLOAD_DIR, resolve("public/uploads"));
    await mkdir(UPLOAD_DIR, { recursive: true });
    const { POST, DELETE } = await import("../app/api/upload/stage/route");
    const { POST: upload } = await import("../app/api/upload/route");
    const { createRoll, createRollWithPhotos } = await import("../app/actions/roll");
    const { PATCH: editRoll } = await import("../app/api/rolls/[id]/route");
    const { stageImage, claimStagedImage, StageFullError, sweepStagedImages } = await import("../lib/stagedImages");
    for (const id of ["owner", "other", "locked", "nearfull"]) {
      await prisma.user.create({ data: {
        id, username: id, password: "stub", email: id + "@example.com", emailVerified: id !== "locked",
      } });
    }
    const buffer = await sharp({ create: { width: 16, height: 24, channels: 3, background: "teal" } })
      .withExif({
        IFD0: { Make: "Panasonic", Model: "DC-S5M2" },
        IFD2: { ISOSpeedRatings: "400", DateTimeOriginal: "2024:02:29 08:35:12" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "25/1 30/1 10/1" },
      }).jpeg().toBuffer();
    const photo = new File([new Uint8Array(buffer)], "frame.jpg", { type: "image/jpeg" });
    const frame = async (day?: string) => {
      const image = sharp(buffer);
      if (day) image.withExif({ IFD2: { DateTimeOriginal: day + " 00:01:02" } });
      return new File([new Uint8Array(await image.jpeg().toBuffer())], "photo.jpg", { type: "image/jpeg" });
    };
    const endpoint = "http://localhost/api/upload";
    const stage = (batchId: string, uploadId: string, file = photo) =>
      POST(new Request(endpoint + "/stage", { method: "POST", body: form({ batchId, uploadId, file }) }));
    const discard = (batchId: string) =>
      DELETE(new Request(endpoint + "/stage?batchId=" + encodeURIComponent(batchId), { method: "DELETE" }));
    const claim = (rollId: string, batchId: string, uploadId: string, orderIndex = 1) =>
      upload(new Request(endpoint, { method: "POST", body: form({
        rollId, batchId, uploadId, orderIndex: String(orderIndex),
      }) }));
    const direct = async (rollId: string, batchId: string, file: File) => {
      const response = await upload(new Request(endpoint, { method: "POST", body: form({
        rollId, batchId, file, uploadId: randomUUID(),
      }) }));
      assert.equal(response.status, 200);
    };
    const exportDay = async (id: string) =>
      (await prisma.roll.findUniqueOrThrow({ where: { id } })).dateDeveloped?.toISOString().slice(0, 10) ?? null;

    await t.test("staging checks the session, verification, upload keys and actual image content", async () => {
      const batch = randomUUID();
      userId = "";
      assert.equal((await stage(batch, randomUUID())).status, 401);
      assert.equal((await discard(batch)).status, 401);
      userId = "locked";
      assert.equal((await stage(batch, randomUUID())).status, 403);
      userId = "owner";
      assert.equal((await stage("../public", randomUUID())).status, 400);
      assert.equal((await stage(batch, "../public")).status, 400);
      assert.equal((await discard("..")).status, 400);
      const invalid = new File(["bad"], "bad.jpg", { type: "image/jpeg" });
      assert.equal((await stage(batch, randomUUID(), invalid)).status, 400);
    });

    await t.test("ready photos attach at creation and late photos fill gaps without a second upload", async () => {
      const batch = randomUUID();
      const ids = [randomUUID(), randomUUID(), randomUUID()];
      for (const id of [ids[2], ids[0], ids[0]]) {
        const response = await stage(batch, id);
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { staged: true, dateTaken: "2024-02-29" });
      }
      assert.equal(await prisma.roll.count(), 0);
      assert.equal(await prisma.photo.count(), 0);
      assert.deepEqual(await readdir(UPLOAD_DIR), []);

      const ready = JSON.stringify(ids.map((uploadId, orderIndex) => ({ uploadId, orderIndex })));
      const create = (title: string) => createRollWithPhotos(form({
        batchId: batch, ready, title, isDigital: "true", showOnProfile: "false", dateDeveloped: "2024-03-05",
      }));
      assert.ok("error" in await create("x".repeat(121)));
      assert.equal(await prisma.roll.count(), 0, "a validation error leaves the draft available for correction");
      const result = await create("Boston");
      assert.ok("id" in result && result.id);
      assert.deepEqual(new Set(result.attached), new Set([ids[0], ids[2]]));
      const roll = await prisma.roll.findUniqueOrThrow({ where: { id: result.id } });
      assert.equal(roll.showOnProfile, false);
      assert.deepEqual(roll.dateDeveloped, new Date("2024-03-05"));
      assert.equal((await stage(batch, ids[1])).status, 200);
      const late = await claim(roll.id, batch, ids[1]);
      assert.equal(late.status, 200);
      assert.equal(await exportDay(roll.id), "2024-03-05", "late arrivals respect a manual date");
      const photos = await prisma.photo.findMany({ where: { rollId: roll.id }, orderBy: { orderIndex: "asc" } });
      assert.deepEqual(photos.map(p => p.orderIndex), [0, 1, 2]);
      for (const p of photos) {
        assert.equal(p.camera, "Panasonic Lumix S5 II");
        assert.equal(p.sensorFormat, "Full frame");
        assert.equal(p.iso, 400);
        assert.equal(p.dateTaken, "2024-02-29");
        assert.equal((await sharp(resolve("public" + p.url)).metadata()).exif, undefined);
      }
      // A lost response must be retryable even after the staged files are gone.
      for (const [i, id] of ids.entries()) {
        const retry = await claim(roll.id, batch, id, 7);
        assert.equal(retry.status, 200);
        assert.equal((await retry.json()).photo.id, photos[i].id);
      }
      assert.equal(await prisma.photo.count(), 3);
      assert.equal((await readdir(UPLOAD_DIR)).length, 9);
    });

    await t.test("only the initial digital batch supplies the earliest saved capture day", async () => {
      const batchId = randomUUID();
      const ready = [0, 1, 2].map(orderIndex => ({ uploadId: randomUUID(), orderIndex }));
      const files = [await frame("2025:01:01"), photo, await frame()];
      for (const { uploadId, orderIndex } of ready) {
        assert.equal((await stage(batchId, uploadId, files[orderIndex])).status, 200);
      }
      const roll = await createRollWithPhotos(form({
        batchId, ready: JSON.stringify(ready), isDigital: "true", dateDeveloped: "",
      }));
      assert.ok("id" in roll && roll.id);
      assert.equal(await exportDay(roll.id), "2024-02-29");

      const late = randomUUID();
      assert.equal((await stage(batchId, late, await frame("2023:12:31"))).status, 200);
      assert.equal((await claim(roll.id, batchId, late, 3)).status, 200);
      assert.equal(await exportDay(roll.id), "2023-12-31");
      await direct(roll.id, randomUUID(), await frame("2010:01:01"));
      assert.equal(await exportDay(roll.id), "2023-12-31", "a different selection cannot move the date");
      await direct(roll.id, batchId, await frame("2022:11:01"));
      await direct(roll.id, batchId, photo);
      assert.equal(await exportDay(roll.id), "2022-11-01", "a direct fallback can only move it earlier");

      for (const dateDeveloped of [null, "2026-01-02"]) {
        const response = await editRoll(new Request("http://localhost", {
          method: "PATCH", body: JSON.stringify({ dateDeveloped }),
        }), { params: Promise.resolve({ id: roll.id }) });
        assert.equal(response.status, 200);
        await direct(roll.id, batchId, await frame("2009:02:01"));
        assert.equal(await exportDay(roll.id), dateDeveloped, "manual edits and clears take priority");
      }
    });

    await t.test("an empty digital roll uses its first editor selection even if the first file lacks EXIF", async () => {
      const title = "Empty digital";
      await assert.rejects(createRoll(null, form({ title, isDigital: "true" })), /NEXT_REDIRECT/);
      const roll = await prisma.roll.findFirstOrThrow({ where: { title } });
      assert.equal(roll.autoExportBatchId, AWAITING_FIRST_BATCH);
      const batchId = randomUUID();
      await direct(roll.id, batchId, await frame());
      await direct(roll.id, randomUUID(), photo);
      assert.equal(await exportDay(roll.id), null);
      await direct(roll.id, batchId, photo);
      assert.equal(await exportDay(roll.id), "2024-02-29");
    });

    await t.test("clearing a suggested export date opts out even before the initial uploads finish", async () => {
      const batchId = randomUUID();
      const uploadId = randomUUID();
      assert.equal((await stage(batchId, uploadId)).status, 200);
      const roll = await createRollWithPhotos(form({
        batchId, ready: JSON.stringify([{ uploadId, orderIndex: 0 }]), isDigital: "true",
        dateDeveloped: "", manualExportDate: "1",
      }));
      assert.ok("id" in roll && roll.id);
      await direct(roll.id, batchId, photo);
      assert.equal(await exportDay(roll.id), null);
    });

    await t.test("a different account cannot discard or claim an attachment, and film ignores EXIF", async () => {
      const batchId = randomUUID();
      const uploadId = randomUUID();
      assert.equal((await stage(batchId, uploadId)).status, 200);
      const create = (title = "Scans") => createRollWithPhotos(form({
        batchId, title, isDigital: "false", ready: JSON.stringify([{ uploadId, orderIndex: 0 }]),
      }));
      userId = "other";
      await discard(batchId);
      const other = await create();
      assert.ok("id" in other && other.id);
      assert.deepEqual(other.attached, []);
      assert.equal((await claim(other.id, batchId, uploadId)).status, 410);
      userId = "owner";
      assert.equal((await claim(other.id, batchId, uploadId)).status, 404);
      assert.ok("error" in await create("  "));
      const film = await create();
      assert.ok("id" in film && film.id);
      assert.deepEqual(film.attached, [uploadId]);
      assert.equal(await exportDay(film.id), null);
      const scan = await prisma.photo.findFirstOrThrow({ where: { rollId: film.id } });
      assert.deepEqual([scan.camera, scan.iso, scan.dateTaken], [null, null, null]);
    });

    await t.test("cleared and expired batches disappear without touching attached frames", async () => {
      const roll = await prisma.roll.create({ data: { userId, title: "Late uploads" } });
      const before = await readdir(UPLOAD_DIR);
      const batch = randomUUID();
      const uploadId = randomUUID();
      assert.equal((await stage(batch, uploadId)).status, 200);
      assert.ok((await discard(batch)).ok);
      // A slow POST may arrive after the picker has already been cleared.
      await stage(batch, uploadId);
      assert.equal((await claim(roll.id, batch, uploadId)).status, 410);
      const next = randomUUID();
      const signal = new AbortController().signal;
      await stageImage(userId, next, uploadId, buffer, signal, 1);
      await assert.rejects(stageImage(userId, next, randomUUID(), buffer, signal, 1), StageFullError);
      await sweepStagedImages(Date.now() + 2 * 60 * 60_000);
      assert.equal(await claimStagedImage(userId, next, uploadId, true), null);
      assert.deepEqual(await readdir(UPLOAD_DIR), before);
      assert.equal(await prisma.photo.count({ where: { rollId: roll.id } }), 0);
    });

    await t.test("a concurrent upload can fill a free slot before the batch is attached", async () => {
      userId = "nearfull";
      const batchId = randomUUID();
      const ready = [0, 1].map(orderIndex => ({ uploadId: randomUUID(), orderIndex }));
      const before = await readdir(UPLOAD_DIR);
      assert.equal((await stage(batchId, ready[0].uploadId)).status, 200);
      assert.equal((await stage(batchId, ready[1].uploadId, await frame("2020:01:01"))).status, 200);
      const roll = await prisma.roll.create({ data: { userId, title: "Another tab" } });
      await prisma.photo.createMany({ data: Array.from({ length: FREE_TIER_PHOTO_LIMIT - 1 },
        (_, orderIndex) => ({ rollId: roll.id, orderIndex, url: "/other.webp" })) });
      const result = await createRollWithPhotos(form({ batchId, isDigital: "true", ready: JSON.stringify(ready) }));
      assert.ok("id" in result && result.id);
      assert.deepEqual(result.attached, [ready[0].uploadId]);
      assert.equal(await exportDay(result.id), "2024-02-29", "unsaved photos do not affect the export date");
      assert.equal(await prisma.photo.count({ where: { roll: { userId } } }), FREE_TIER_PHOTO_LIMIT);
      assert.equal((await readdir(UPLOAD_DIR)).length, before.length + 3, "only the saved frame keeps its files");
      assert.equal((await stage(batchId, randomUUID())).status, 403);
      assert.equal((await claim(result.id, batchId, ready[1].uploadId)).status, 403);
    });
  } finally {
    process.chdir(project);
    await prisma.$disconnect();
  }
});
