import { captureLine, collectionDetails, parseCapturePatch } from "../lib/photoCapture";
import assert from "node:assert/strict";
import test from "node:test";
import { cameraCatalog, digitalCameras, sensorFormats } from "../lib/cameras";
import { captureSummary } from "../lib/capture";
import archive from "../lib/digitalCameras.json";
import { formatChoices, formatSelection } from "../lib/filmFormats";
import { buildSuggestions, matchesRollSearch } from "../lib/metadataSearch";
import { parseNewRoll, parseRollDetails } from "../lib/rollDetails";

test("digital camera names have sources and stay distinct from film models", () => {
  assert.ok(digitalCameras.length >= 5900);
  assert.ok(digitalCameras.filter((entry) => entry.sensorFormat).length >= 4100);
  for (const [name, id, sensor, ...aliases] of archive.cameras as [string, number, string, ...string[]][]) {
    assert.match(archive.sources[id], /^https?:\/\//);
    assert.ok(sensor.length <= 80);
    for (const value of [name, ...aliases]) {
      assert.ok(value.trim() && value === value.trim() && value.length <= 80);
    }
  }
  const catalog = cameraCatalog(false);
  assert.equal(buildSuggestions(catalog, [], "camera")("").length, catalog.length);
});

test("camera search finds digital and film models from either mode", () => {
  for (const digital of [true, false]) {
    const lookup = buildSuggestions(cameraCatalog(digital), ["Ricoh XR-10"], "camera");
    for (const query of ["r8", "eos r8", "canon r8", "canonr8"]) {
      const result = lookup(query)[0];
      assert.equal(result.name, "Canon EOS R8");
      assert.equal(result.isDigital, true);
      assert.equal(result.sensorFormat, "Full frame");
    }
    assert.equal(lookup("a7iv")[0].name, "Sony a7 IV");
    assert.equal(lookup("x100vi")[0].sensorFormat, "APS-C");
    assert.equal(lookup("gr iii")[0].name, "Ricoh GR III");
    for (const query of ["canon m50 ii", "Canon EOS M50m2", "m50m2", "canon m50 mk2"]) {
      assert.equal(lookup(query)[0].name, "Canon EOS M50 Mark II");
      assert.equal(lookup(query)[0].sensorFormat, "APS-C");
    }
    assert.equal(lookup("nikon z8")[0].sensorFormat, "Full frame");
    assert.equal(lookup("iphone 15 pro")[0].isDigital, true);
    assert.equal(lookup("xr10")[0].isDigital, false);
  }
  const sensors = buildSuggestions(sensorFormats, [], "sensorFormat");
  assert.equal(sensors("m43")[0].name, "Micro Four Thirds");
  assert.equal(sensors("36x24")[0].name, "Full frame");
});

test("one picker sets compatible dimensions, but format-only and custom rolls stay valid", () => {
  const lookup = buildSuggestions(formatChoices, [], "formatChoice");
  for (const [query, filmFormat, frameSize] of [
    ["35", "35mm", "24×36 mm"], ["half frame", "35mm", "18×24 mm"],
    ["36x24", "35mm", "24×36 mm"], ["645", "120", "6×4.5 cm"],
    ["120", "120", "6×4.5 cm"], ["7x6", "120", "6×7 cm"],
    ["220 6x7", "220", "6×7 cm"], ["4x5", "4×5 in", null],
  ] as const) {
    const pair = { filmFormat, frameSize };
    assert.deepEqual(formatSelection(lookup(query)[0].name), pair);
    if (query !== "35" && query !== "120") assert.deepEqual(formatSelection(query), pair);
  }
  assert.deepEqual(formatSelection("120"), { filmFormat: "120", frameSize: null });
  assert.deepEqual(formatSelection("My back"), { filmFormat: "My back", frameSize: null });
  // A label for one format leaves the frame blank. A label shared by several stays as typed.
  for (const [query, filmFormat] of [
    ["120 film", "120"], ["220 film", "220"], ["35mm film", "35mm"], ["vest pocket", "127"],
    ["large format", "large format"], ["LF", "LF"], ["Sheet film", "Sheet film"], ["Instant", "Instant"], ["Cine", "Cine"],
    ["8x10", "8×10 in"], ["10x8", "8×10 in"], ["5x4", "4×5 in"],
  ]) assert.deepEqual(formatSelection(query), { filmFormat, frameSize: null }, query);
  for (const [query, sheet] of [["8x10", "8×10 in"], ["18x24", "18×24 cm"], ["24x30", "24×30 cm"]]) {
    assert.ok(lookup(query).some((item) => item.name === sheet), query);
  }
  assert.deepEqual(formatSelection(""), { filmFormat: null, frameSize: null });
});

test("digital rolls use capture dates and sensor metadata in the gallery and search", () => {
  const form = new FormData();
  const values = { title: "Boston", isDigital: "true", dateTaken: "2024-02-29",
    camera: "Canon EOS R8", sensorFormat: " Full frame ", filmStock: "Gold 200", lab: "Home" };
  for (const [name, value] of Object.entries(values)) form.set(name, value);
  const roll = parseNewRoll(form);
  assert.ok("data" in roll);
  assert.equal(roll.data.isDigital, true);
  assert.equal(roll.data.dateTaken?.toISOString().slice(0, 10), values.dateTaken);
  assert.equal(roll.data.filmStock, null);
  assert.equal(roll.data.lab, null);
  assert.equal(captureSummary(roll.data), "Digital · Full frame");
  assert.ok(matchesRollSearch(roll.data, "digital R8 full frame"));
  assert.ok(!matchesRollSearch(roll.data, "Gold"));
  assert.ok(!matchesRollSearch({ title: "Boston", camera: "Fujifilm X-T5", isDigital: true }, "film"));
  assert.ok("error" in parseRollDetails({ dateTaken: "2025-02-29" }));
  assert.ok("error" in parseRollDetails({ sensorFormat: "a".repeat(81) }));
  assert.ok("error" in parseRollDetails({ isDigital: 1 }));
  form.set("isDigital", "no");
  assert.ok("error" in parseNewRoll(form));
});

test("digital export dates are optional, validated and independent of capture dates", () => {
  const form = new FormData();
  form.set("isDigital", "true");
  form.set("dateTaken", "2024-02-29");
  form.set("dateDeveloped", "2024-03-09");
  const roll = parseNewRoll(form);
  assert.ok("data" in roll);
  assert.deepEqual(roll.data.dateTaken, new Date("2024-02-29"));
  assert.deepEqual(roll.data.dateDeveloped, new Date("2024-03-09"));
  for (const date of ["2025-02-29", "0000-01-01", "yesterday"]) {
    form.set("dateDeveloped", date);
    assert.deepEqual(parseNewRoll(form), { error: "Enter a valid export date." });
  }
  form.set("dateDeveloped", "");
  const undated = parseNewRoll(form);
  assert.ok("data" in undated);
  assert.equal(undated.data.dateDeveloped, null);
  assert.deepEqual(undated.data.dateTaken, new Date("2024-02-29"));
});

test("digital collections need no typing and keep photo visibility separate from listing", () => {
  const form = new FormData();
  form.set("isDigital", "true");
  form.set("showPhotoDetails", "false");
  form.set("title", "  ");
  const result = parseNewRoll(form);
  assert.ok("data" in result);
  assert.equal(result.data.title, "Untitled collection");
  assert.equal(result.data.showPhotoDetails, false);
  assert.equal(result.data.showOnProfile, true);
  assert.ok("error" in parseRollDetails({ showPhotoDetails: "false" }));
  form.set("isDigital", "false");
  assert.ok("error" in parseNewRoll(form));
});

test("photo edits normalize units and reject unsupported fields and broken exposure settings", () => {
  const patch = parseCapturePatch({ aperture: "ƒ/2,8", shutterSpeed: "1 / 125 s", iso: "1600", focalLength: "28 mm", lens: "" });
  assert.ok("data" in patch);
  assert.deepEqual(patch.data, { aperture: "2.8", shutterSpeed: "1/125", iso: 1600, focalLength: "28", lens: null });
  assert.equal(captureLine(patch.data), "28mm · f/2.8 · 1/125s · ISO 1600");
  for (const value of [{ gps: "ignored" }, { aperture: "f/0" }, { shutterSpeed: "1/0" },
    { shutterSpeed: "-3" }, { iso: 1.3 }, { camera: 123 }, { dateTaken: "2026-04-31" }]) {
    assert.ok("error" in parseCapturePatch(value));
  }
});

test("older M50m2 imports share a roll tag with new uploads without changing saved details", () => {
  const legacy = Object.freeze({ camera: "Canon EOS M50m2", sensorFormat: null });
  const current = { camera: "Canon EOS M50 Mark II", sensorFormat: "APS-C" };
  for (const photos of [[legacy], [legacy, current], [current, legacy]]) {
    const details = collectionDetails(photos);
    assert.equal(details.camera, current.camera);
    assert.equal(captureSummary(details), "Digital · APS-C");
    assert.ok(matchesRollSearch({ title: "Test", ...details }, "m50 aps-c"));
  }
  assert.equal(collectionDetails([{ ...legacy, sensorFormat: "Custom" }]).sensorFormat, "Custom");
  assert.equal(collectionDetails([{ ...current, sensorFormat: null }]).sensorFormat, null);
  for (const other of [{}, { camera: "Canon EOS M50m20" }, { camera: "Canon EOS R8", sensorFormat: "Full frame" }]) {
    const mixed = collectionDetails([legacy, other]);
    assert.equal(mixed.sensorFormat, null);
    assert.equal(mixed.camera, null);
  }
});

test("a collection only summarizes shared equipment and searches for individual cameras", () => {
  const summary = collectionDetails([
    { camera: "Canon EOS R8", lens: "28mm", dateTaken: "2026-09-10" },
    { camera: "Canon EOS R8", lens: "50mm", dateTaken: "2026-09-08" },
  ]);
  assert.equal(summary.dateTaken, "2026-09-08");
  assert.equal(summary.camera, "Canon EOS R8");
  assert.equal(summary.lens, null);
  assert.equal(collectionDetails([{ camera: "Canon EOS R8" }, {}]).camera, null);
  assert.ok(matchesRollSearch({ title: "Tokyo", isDigital: true, photoKeywords: ["RF 50mm", "ISO 800"] }, "digital rf 50mm 800"));
});
