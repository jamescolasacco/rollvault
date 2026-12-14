import assert from "node:assert/strict";
import test from "node:test";
import { recentMetadata } from "../lib/metadataSearch";
import { setupDatabase } from "./database";

test("recents keep actual format and frame pairs, including custom and incomplete records", () => {
  const history = recentMetadata([
    { filmFormat: "220", frameSize: "6×7 cm" },
    { filmFormat: "120", frameSize: "6×7 cm" },
    { filmFormat: "120", frameSize: "6x7 cm" },
    { filmFormat: " Handmade · back ", frameSize: "12×18 mm" },
    { filmFormat: "35mm" },
    { frameSize: "Custom gate" },
    { isDigital: true, filmFormat: "Ignore", frameSize: "Ignore" },
    { filmFormat: "  " },
  ]);
  assert.deepEqual(history.formatChoice, [
    "220 · 6×7 cm", "120 · 6×7 cm", "Handmade · back · 12×18 mm", "35mm", "Frame · Custom gate",
  ]);
  assert.deepEqual(history.formatPairs?.slice(2), [
    { name: "Handmade · back · 12×18 mm", filmFormat: "Handmade · back", frameSize: "12×18 mm" },
    { name: "35mm", filmFormat: "35mm", frameSize: null },
    { name: "Frame · Custom gate", filmFormat: null, frameSize: "Custom gate" },
  ]);
});

test("camera recents respect medium and exposure values preserve decimal points and fractions", () => {
  const history = recentMetadata([
    { isDigital: true, camera: "Canon EOS R8", lens: "L".repeat(110), sensorFormat: "Full frame",
      iso: 800, shutterSpeed: "1/250", aperture: "2.8", focalLength: "3.5" },
    { isDigital: false, camera: "Ricoh XR-10", iso: 100 },
    { isDigital: true, camera: "canon eos r8", iso: 800, shutterSpeed: "1250", aperture: "28", focalLength: "35" },
  ]);
  assert.deepEqual(history.digitalCamera, ["Canon EOS R8"]);
  assert.deepEqual(history.filmCamera, ["Ricoh XR-10"]);
  assert.deepEqual(history.lens, ["L".repeat(110)]);
  assert.deepEqual(history.sensorFormat, ["Full frame"]);
  assert.deepEqual(history.iso, ["800", "100"]);
  assert.deepEqual(history.shutterSpeed, ["1/250", "1250"]);
  assert.deepEqual(history.aperture, ["2.8", "28"]);
  assert.deepEqual(history.focalLength, ["3.5", "35"]);
});

test("each recent list has an independent limit", () => {
  const history = recentMetadata([
    ...Array.from({ length: 50 }, (_, i) => ({ camera: "Digital " + i, isDigital: true })),
    { camera: "Film", isDigital: false },
  ]);
  assert.equal(history.digitalCamera?.length, 40);
  assert.equal(history.digitalCamera?.at(-1), "Digital 39");
  assert.deepEqual(history.filmCamera, ["Film"]);
});

test("private photo history includes saved settings from this owner's digital collections only", async (t) => {
  await setupDatabase(t);
  const { prisma } = await import("../lib/prisma");
  const { vaultCaptures } = await import("../lib/vaultCaptures");
  try {
    for (const id of ["owner", "other"]) {
      await prisma.user.create({ data: { id, username: id, password: "stub", email: id + "@example.com" } });
    }
    const collection = (userId: string, isDigital: boolean, iso: number) => prisma.roll.create({
      data: {
        userId, isDigital, title: "Test",
        photos: { create: { url: "/private.webp", camera: "Canon EOS R8", iso,
          aperture: "2.8", shutterSpeed: "1/250", focalLength: "28" } },
      },
    });
    const digital = await collection("owner", true, 400);
    await collection("owner", false, 800);
    await collection("other", true, 1600);
    const { groups } = await vaultCaptures("owner");
    assert.deepEqual([...groups.keys()], [digital.id]);
    const history = recentMetadata(groups.get(digital.id)!.map((photo) => ({ ...photo, isDigital: true })));
    assert.deepEqual(history.iso, ["400"]);
    assert.deepEqual(history.aperture, ["2.8"]);
    assert.deepEqual(history.shutterSpeed, ["1/250"]);
    assert.deepEqual(history.focalLength, ["28"]);
    assert.doesNotMatch(JSON.stringify(history), /private\.webp/);

    await prisma.photo.updateMany({ where: { rollId: digital.id }, data: { camera: "SONY ILCE-7M4" } });
    const index = await vaultCaptures("owner");
    const result = index.summarize(digital);
    assert.equal(result.camera, "Sony a7 IV");
    assert.equal(result.sensorFormat, "Full frame");
    assert.ok("photoKeywords" in result && Array.isArray(result.photoKeywords) && result.photoKeywords.includes("SONY ILCE-7M4"));
    assert.equal(index.groups.get(digital.id)?.[0].camera, "Sony a7 IV");
    const stored = await prisma.photo.findFirstOrThrow({ where: { rollId: digital.id } });
    assert.equal(stored.camera, "SONY ILCE-7M4");
    assert.equal(stored.sensorFormat, null);
  } finally {
    await prisma.$disconnect();
  }
});
