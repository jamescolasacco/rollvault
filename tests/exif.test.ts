import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { readPhotoCapture } from "../lib/exif";
import { importCapture } from "../lib/importCapture";

const image = () => sharp({ create: { width: 16, height: 16, channels: 3, background: "teal" } });

test("digital uploads read camera-local exposure data and never import private EXIF fields", async () => {
  const tagged = image().withExif({
    IFD0: { Make: "Canon", Model: "Canon EOS R8", Artist: "Private", DateTime: "2025:06:14 12:15:00" },
    IFD2: {
      LensMake: "Canon", LensModel: "RF28mm F2.8 STM", FNumber: "28/10",
      FocalLength: "28/1", ExposureTime: "1/250", ISOSpeedRatings: "400",
      DateTimeOriginal: "2024:02:29 00:01:02", OffsetTimeOriginal: "+11:00",
      BodySerialNumber: "1234", LensSerialNumber: "4321", CameraOwnerName: "Private",
    },
    IFD3: { GPSLatitudeRef: "N", GPSLatitude: "25/1 30/1 10/1" },
  });
  for (const format of ["jpeg", "png", "webp", "avif"] as const) {
    const buffer = await tagged.clone().toFormat(format).toBuffer();
    assert.deepEqual(await readPhotoCapture(buffer), {
      camera: "Canon EOS R8", lens: "Canon RF28mm F2.8 STM", aperture: "2.8",
      focalLength: "28", shutterSpeed: "1/250", iso: 400, dateTaken: "2024-02-29",
    }, format);
  }
});

test("Canon M50 Mark II EXIF spellings resolve to APS-C without matching other bodies", async () => {
  async function upload(Model: string, Make?: string) {
    const buffer = await image().withExif({ IFD0: Make ? { Make, Model } : { Model } }).jpeg().toBuffer();
    return importCapture(buffer);
  }
  for (const model of ["Canon EOS M50m2", "EOS M50m2", "M50m2", "Canon EOS M50 Mk II", "Canon M50 Mk2"]) {
    const expected = { camera: "Canon EOS M50 Mark II", sensorFormat: "APS-C" };
    assert.deepEqual(await upload(model, "Canon"), expected, model);
    assert.deepEqual(await upload(model), expected, model);
  }
  assert.deepEqual(await upload("Canon EOS M50"), { camera: "Canon EOS M50", sensorFormat: "APS-C" });
  assert.deepEqual(await upload("Canon EOS R8"), { camera: "Canon EOS R8", sensorFormat: "Full frame" });
  assert.deepEqual(await upload("Canon EOS M50m20"), { camera: "Canon EOS M50m20" });
});

test("fallback APEX tags, long exposures, high ISO and partial metadata", async () => {
  const file = await image().withExif({
    IFD0: { Make: "NIKON CORPORATION", Model: "NIKON Z 8", DateTime: "2024:06:10 09:00:00" },
    IFD2: {
      DateTimeOriginal: "2025:02:29 00:01:02", ISOSpeedRatings: "65535", ISOSpeed: "102400",
      LensModel: "Unknown", ApertureValue: "4/1", ShutterSpeedValue: "-2/1",
    },
  }).jpeg().toBuffer();
  assert.deepEqual(await readPhotoCapture(file), {
    camera: "NIKON Z 8", iso: 102400, aperture: "4", shutterSpeed: "4",
  });
  const partial = await image().withExif({
    IFD2: { FocalLength: "675/100", ExposureTime: "3/2", FNumber: "0/1" },
  }).jpeg().toBuffer();
  assert.deepEqual(await readPhotoCapture(partial), { focalLength: "6.75", shutterSpeed: "1.5" });
});

test("standalone big-endian TIFF reads inline and offset values", async () => {
  // A one-pixel grayscale TIFF with a single directory and no JPEG Exif prefix.
  const offset = 8 + 2 + 12 * 12 + 4;
  const data = Buffer.alloc(offset + 6 + 8 + 1);
  data.write("MM");
  data.writeUInt16BE(42, 2);
  data.writeUInt32BE(8, 4);
  data.writeUInt16BE(12, 8);
  const tags = [
    [256, 3, 1, 1], [257, 3, 1, 1], [258, 3, 1, 8], [259, 3, 1, 1], [262, 3, 1, 1],
    [271, 2, 6, offset], [272, 2, 3, 0x52380000], // Canon, R8
    [273, 4, 1, data.length - 1], [277, 3, 1, 1], [278, 4, 1, 1], [279, 4, 1, 1],
    [0x829a, 5, 1, offset + 6],
  ];
  for (const [i, [id, type, count, value]] of tags.entries()) {
    const entry = 10 + i * 12;
    data.writeUInt16BE(id, entry);
    data.writeUInt16BE(type, entry + 2);
    data.writeUInt32BE(count, entry + 4);
    if (type === 3) data.writeUInt16BE(value, entry + 8);
    else data.writeUInt32BE(value, entry + 8);
  }
  data.write("Canon", offset);
  data.writeUInt32BE(1, offset + 6);
  data.writeUInt32BE(125, offset + 10);
  assert.deepEqual(await readPhotoCapture(data), { camera: "Canon R8", shutterSpeed: "1/125" });
  data.writeUInt32BE(0, offset + 10);
  assert.deepEqual(await readPhotoCapture(data), { camera: "Canon R8" });
});

test("stripped photos, corrupt files and invalid TIFF pointers have no inferred metadata", async () => {
  const stripped = await image().jpeg().toBuffer();
  assert.deepEqual(await readPhotoCapture(stripped), {});
  assert.deepEqual(await readPhotoCapture(Buffer.from("not a photo")), {});
  const tagged = await image().withExif({ IFD0: { Model: "Test" } }).jpeg().toBuffer();
  const start = tagged.indexOf("Exif\0\0");
  assert.ok(start > 0);
  tagged.writeUInt32LE(0xffffffff, start + 10);
  assert.deepEqual(await readPhotoCapture(tagged), {});
});
