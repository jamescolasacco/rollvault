import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { digitalModels, findDigitalCamera, resolvePhotoCamera, sensorForCameraEdit } from "../lib/digitalCamera";
import { collectionDetails } from "../lib/photoCapture";
import { importCapture } from "../lib/importCapture";
import { digitalCameras } from "../lib/cameras";
import { buildEntrySearch } from "../lib/entrySuggestions";

const samples = [
  ["Canon", "EOS R6m2", "Canon EOS R6 Mark II", "Full frame"],
  ["Canon", "Canon EOS 5Dm4", "Canon EOS 5D Mark IV", "Full frame"],
  ["Canon", "Canon EOS Rebel T7i", "Canon EOS 800D", "APS-C"],
  ["NIKON CORPORATION", "NIKON Z 6_2", "Nikon Z6 II", "Full frame"],
  ["SONY", "ILCE-7M4", "Sony a7 IV", "Full frame"],
  ["SONY", "DSC-HX99", "Sony Cyber-shot DSC-HX99", "1/2.3-inch"],
  ["Panasonic", "DC-S5M2", "Panasonic Lumix S5 II", "Full frame"],
  ["Panasonic", "DMC-G7", "Panasonic Lumix G7", "Micro Four Thirds"],
  ["OLYMPUS CORPORATION", "E-M1MarkIII", "Olympus OM-D E-M1 Mark III", "Micro Four Thirds"],
  ["OM Digital Solutions", "OM-1MarkII", "OM System OM-1 Mark II", "Micro Four Thirds"],
  ["OM Digital Solutions", "TG-7", "OM System TG-7", "1/2.3-inch"],
  ["RICOH IMAGING COMPANY, LTD.", "PENTAX K-1 Mark II", "Pentax K-1 Mark II", "Full frame"],
  ["FUJIFILM", "X-T30 II", "Fujifilm X-T30 II", "APS-C"],
  ["HASSELBLAD", "X2D 100C", "Hasselblad X2D 100C", "Medium format"],
  ["CASIO COMPUTER CO.,LTD.", "EX-Z850", "Casio Exilim EX-Z850", "1/1.8-inch"],
  ["EASTMAN KODAK COMPANY", "KODAK Z650 ZOOM DIGITAL CAMERA", "Kodak EasyShare Z650", "1/2.5-inch"],
];

test("real EXIF spellings agree with older imports, new uploads and mixed-age rolls", async () => {
  for (const [Make, Model, camera, sensorFormat] of samples) {
    const file = await sharp({ create: { width: 8, height: 8, channels: 3, background: "teal" } })
      .withExif({ IFD0: { Make, Model } }).jpeg().toBuffer();
    const imported = await importCapture(file);
    assert.deepEqual(imported, { camera, sensorFormat }, Model);
    const old = Object.freeze({ camera: Make + " " + Model, sensorFormat: null });
    const summary = collectionDetails([old, imported]);
    assert.equal(summary.camera, camera, Model);
    assert.equal(summary.sensorFormat, sensorFormat, Model);
  }
});

test("the full catalog round-trips and name collisions cannot pick a different camera", () => {
  for (const model of digitalModels) {
    assert.equal(findDigitalCamera(model.name), model);
    assert.equal(resolvePhotoCamera({ camera: model.name, sensorFormat: undefined }).sensorFormat, model.sensorFormat);
    for (const alias of model.aliases) {
      const result = findDigitalCamera(alias);
      if (result) assert.equal(result, model, alias);
    }
  }
  for (const name of ["R8", "D60", "SL2", "T7", "Leica M", "A1902", "Nikon EOS R6m2", "Canon R6m20", "ILCE-7M4A", "X-T"]) {
    assert.equal(findDigitalCamera(name), undefined, name);
    const raw = { camera: name, sensorFormat: null };
    assert.equal(resolvePhotoCamera(raw), raw);
  }
  assert.equal(findDigitalCamera("Canon R8")?.sensorFormat, "Full frame");
  assert.equal(findDigitalCamera("Ricoh R8")?.sensorFormat, "1/2.3-inch");
  assert.equal(findDigitalCamera("iPhone 15 Pro")?.sensorFormat, undefined);
  assert.equal(findDigitalCamera("Z 6_2")?.name, "Nikon Z6 II");
});

test("camera search and edit defaults share the model index and protect mixed or custom settings", () => {
  const lookup = buildEntrySearch("camera", [], digitalCameras);
  for (const query of ["EOS R6m2", "Panasonic DC-S5M2", "Sony DSC-HX99", "Olympus E-M1m3"]) {
    assert.equal(lookup(query).items[0]?.name, findDigitalCamera(query)?.name, query);
  }
  const empty = { camera: null, sensorFormat: null };
  const full = { camera: "Sony a7 IV", sensorFormat: "Full frame" };
  const manual = { camera: "Sony a7 IV", sensorFormat: "Super 35" };
  assert.equal(sensorForCameraEdit([empty, empty], "X-T5"), "APS-C");
  assert.equal(sensorForCameraEdit([full], "X-T5"), "APS-C");
  assert.equal(sensorForCameraEdit([full, empty], "X-T5"), undefined);
  assert.equal(sensorForCameraEdit([manual], "X-T5"), undefined);
  assert.equal(sensorForCameraEdit([empty], "R8"), undefined);
  assert.equal(collectionDetails([{ camera: "SONY ILCE-7M4", sensorFormat: "Custom" }]).sensorFormat, "Custom");
  assert.equal(collectionDetails([{ camera: "Sony a7 IV", sensorFormat: null }]).sensorFormat, null);
  assert.equal(collectionDetails([full, { camera: "DSC-HX99" }]).sensorFormat, null);
  assert.equal(collectionDetails([full, empty]).sensorFormat, null);
});
