import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { setupDatabase } from "./database";

test("digital uploads import only capture details and edits apply to exactly one owned selection", async (t) => {
  const dir = await setupDatabase(t);
  const project = process.cwd();
  const auth = createRequire(import.meta.url)("next-auth/next");
  let signedIn = true;
  t.mock.method(auth, "getServerSession", async () => signedIn ? { user: { id: "owner" } } : null);
  const { prisma } = await import("../lib/prisma");
  try {
    process.chdir(dir);
    const { UPLOAD_DIR } = await import("../lib/images");
    assert.equal(UPLOAD_DIR, join(process.cwd(), "public/uploads"));
    const { POST } = await import("../app/api/upload/route");
    const { PATCH } = await import("../app/api/photos/bulk/route");
    const { PHOTO_CAPTURE_SELECT } = await import("../lib/photoCapture");
    for (const id of ["owner", "other"]) {
      await prisma.user.create({ data: {
        id, username: id, email: id + "@example.com", password: "stub", emailVerified: true,
      } });
    }
    const roll = (title: string, isDigital = true, userId = "owner") =>
      prisma.roll.create({ data: { userId, title, isDigital } });
    const digital = await roll("Digital");
    const film = await roll("Film", false);
    const other = await roll("Another collection");
    const foreign = await roll("Another user", true, "other");

    const source = await sharp({ create: { width: 32, height: 16, channels: 3, background: "teal" } })
      .withExif({
        IFD0: { Make: "Canon", Model: "EOS R8", Artist: "Private owner" },
        IFD2: {
          LensMake: "Canon", LensModel: "RF28mm F2.8 STM", FNumber: "28/10",
          ExposureTime: "1/250", FocalLength: "28/1", ISOSpeedRatings: "400",
          DateTimeOriginal: "2024:02:29 00:01:02", BodySerialNumber: "private-serial",
        },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "25/1 30/1 10/1" },
      }).jpeg().toBuffer();
    const send = async (rollId: string, buffer: Buffer, uploadId: string = randomUUID()) => {
      const form = new FormData();
      form.set("rollId", rollId);
      form.set("uploadId", uploadId);
      form.set("file", new File([new Uint8Array(buffer)], "photo.jpg", { type: "image/jpeg" }));
      const response = await POST(new Request("http://localhost/api/upload", { method: "POST", body: form }));
      assert.equal(response.status, 200);
      const { photo } = await response.json();
      assert.doesNotMatch(JSON.stringify(photo), /private-serial|Private owner|gpsLatitude|bodySerialNumber/i);
      return photo.id as string;
    };
    const read = (id: string) => prisma.photo.findUniqueOrThrow({ where: { id }, select: PHOTO_CAPTURE_SELECT });
    const key = randomUUID();
    const first = await send(digital.id, source, key);
    const original = {
      camera: "Canon EOS R8", lens: "Canon RF 28mm f/2.8 STM", sensorFormat: "Full frame",
      dateTaken: "2024-02-29", iso: 400, aperture: "2.8", shutterSpeed: "1/250", focalLength: "28",
    };
    assert.deepEqual(await read(first), original);
    const stored = await prisma.photo.update({ where: { id: first }, data: { caption: "Morning" } });
    for (const path of [stored.url, stored.displayUrl, stored.thumbUrl]) {
      assert.ok(path);
      const derivative = await sharp(join(dir, "public", path)).metadata();
      assert.equal(derivative.format, "webp");
      assert.equal(derivative.exif, undefined);
    }
    const second = await send(digital.id, await sharp(source).jpeg().toBuffer());
    const scan = await send(film.id, source);
    for (const id of [second, scan]) assert.ok(Object.values(await read(id)).every((v) => v === null));
    const extra = await send(digital.id, source);
    const another = await send(other.id, source);
    const stranger = await prisma.photo.create({ data: { rollId: foreign.id, url: "/other.webp" } });
    const patch = (ids: unknown, changes: object) => PATCH(new Request("http://localhost/api/photos/bulk", {
      method: "PATCH", body: JSON.stringify({ ids, changes }),
    }));

    const single = await patch([first], { aperture: "f/4", iso: 800 });
    assert.equal(single.status, 200);
    const corrected = { ...original, aperture: "4", iso: 800 };
    assert.deepEqual((await single.json()).photos, [{ id: first, ...corrected }]);
    assert.equal(await send(digital.id, source, key), first);
    assert.deepEqual(await read(first), corrected, "retry must preserve edits");
    const bulk = await patch([first, second], { lens: "Adapted lens", shutterSpeed: "1/60 s", dateTaken: null });
    assert.equal(bulk.status, 200);
    const shared = { lens: "Adapted lens", shutterSpeed: "1/60", dateTaken: null };
    assert.deepEqual(await read(first), { ...corrected, ...shared });
    assert.deepEqual(await read(second), {
      ...shared, camera: null, iso: null, aperture: null, sensorFormat: null, focalLength: null,
    });
    assert.deepEqual(await read(extra), original);
    assert.equal((await prisma.photo.findUniqueOrThrow({ where: { id: first } })).caption, "Morning");

    const legacy = await prisma.photo.create({ data: {
      rollId: digital.id, url: "/legacy.webp", camera: "Panasonic DC-GH5",
    } });
    const edit = async (changes: object) => {
      const response = await patch([legacy.id], changes);
      assert.equal(response.status, 200);
      return (await response.json()).photos[0];
    };
    assert.equal((await edit({ iso: 200 })).sensorFormat, "Micro Four Thirds");
    assert.equal((await read(legacy.id)).camera, "Panasonic DC-GH5", "unrelated edits leave old tags intact");
    assert.equal((await edit({ sensorFormat: null })).sensorFormat, null);
    assert.equal((await edit({ iso: 400 })).sensorFormat, null, "an explicit clear survives later reads");
    assert.equal((await edit({ camera: "ILCE-7M4" })).sensorFormat, "Full frame");
    assert.equal((await read(legacy.id)).camera, "Sony a7 IV");
    assert.equal((await edit({ camera: "Fuji X-T5" })).sensorFormat, "APS-C");
    assert.equal((await edit({ sensorFormat: "Custom" })).sensorFormat, "Custom");
    assert.equal((await edit({ camera: "Canon EOS R6m2" })).sensorFormat, "Custom");
    assert.equal((await edit({ camera: "Nikon Z8", sensorFormat: null })).sensorFormat, null);
    const mixed = await patch([legacy.id, first], { camera: "Fujifilm X-T5" });
    assert.equal(mixed.status, 200);
    assert.equal((await read(legacy.id)).sensorFormat, null);
    assert.equal((await read(first)).sensorFormat, "Full frame");

    const snapshot = () => prisma.photo.findMany({ orderBy: { id: "asc" } });
    const before = await snapshot();
    for (const ids of [[], [first, first], [first, 1], [first, ""], "invalid"]) {
      assert.equal((await patch(ids, { iso: 100 })).status, 400);
    }
    for (const changes of [{ iso: 0 }, { iso: 100, caption: "Changed" }, { dateTaken: "2025-02-29" }, {}]) {
      assert.equal((await patch([first, second], changes)).status, 400);
    }
    for (const ids of [[scan], [stranger.id], [first, "missing"], [first, another], [first, stranger.id], [first, scan]]) {
      assert.equal((await patch(ids, { iso: 100 })).status, 403);
    }
    signedIn = false;
    assert.equal((await patch([first], { iso: 100 })).status, 401);
    assert.deepEqual(await snapshot(), before, "invalid selections must leave every photo unchanged");
  } finally {
    process.chdir(project);
    await prisma.$disconnect();
  }
});
