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
    assert.equal(lookup("canon m50 ii")[0].name, "Canon EOS M50 Mark II");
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
