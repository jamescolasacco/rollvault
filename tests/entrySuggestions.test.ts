import assert from "node:assert/strict";
import test from "node:test";
import { cameraCatalog, digitalCameras, sensorFormats } from "../lib/cameras";
import { buildEntrySearch, displayValue, type EntryField } from "../lib/entrySuggestions";
import { filmFormats, formatChoices, frameSizes } from "../lib/filmFormats";
import { filmStocks } from "../lib/filmStocks";
import type { CatalogEntry } from "../lib/metadataSearch";

const fields: [EntryField, CatalogEntry[], string, string, string][] = [
  ["camera", cameraCatalog(false), "Ricoh XR-10M", "xr10", "ae1"],
  ["camera", digitalCameras, "Canon EOS R8", "r8", "x100vi"],
  ["lens", [], "Canon RF 28mm f/2.8 STM", "canon", "7artisans 35 t1.5"],
  ["filmStock", filmStocks, "Kodak Portra 800", "por", "hp5"],
  ["formatChoice", formatChoices, "120 · 6×7 cm", "7x6", "35"],
  ["filmFormat", filmFormats, "35mm", "135", "120"],
  ["frameSize", frameSizes("120"), "6×7 cm", "6x7", "645"],
  ["sensorFormat", sensorFormats, "Full frame", "fx", "m43"],
  ["lab", [{ name: "Home", aliases: ["DIY"] }], "Café Lab", "cafe", "diy"],
];

test("empty fields never list a catalog, saved entries match first and unmatched terms fall back", () => {
  for (const [field, catalog, saved, query, alternate] of fields) {
    const blank = buildEntrySearch(field, [], catalog);
    for (const initial of ["", "  ", ".", "a"]) assert.equal(blank(initial).kind, "empty", field);
    const search = buildEntrySearch(field, [saved], catalog);
    for (const text of ["", query]) {
      const result = search(text);
      assert.equal(result.kind, "recent", field);
      assert.deepEqual(result.items.map((item) => item.name), [saved], field);
    }
    assert.equal(search(alternate).kind, "catalog", field);
    assert.deepEqual(search("").items.map((item) => item.name), [saved], field);
    assert.equal(blank("").kind, "empty");
  }
});

test("short camera names, narrowing and an explicit catalog search keep other variants accessible", () => {
  const search = buildEntrySearch("camera", ["Ricoh XR-10M"], cameraCatalog(false));
  assert.equal(search("xr10").canSearchAll, true);
  assert.equal(search("xr10", true).items[0].name, "Ricoh XR-10");
  assert.equal(search("xr10").items[0].name, "Ricoh XR-10M");
  assert.equal(search("", true).kind, "empty");
  assert.equal(search("ca").kind, "empty");
  assert.equal(search("can").kind, "narrow");
  assert.equal(search("r8").items[0].name, "Canon EOS R8");
  assert.equal(search("gr").items[0].name, "Ricoh GR III");
  assert.equal(buildEntrySearch("filmStock", ["Kodak Portra 800"], filmStocks)("por").items[0].iso, 800);
  assert.equal(buildEntrySearch("lens", ["Ricoh GR 28mm f/2.8 (GR1)"], [])("ricoh", true).kind, "catalog");
});

test("exposure history accepts displayed units, keeps raw values and never guesses a setting", () => {
  for (const [field, saved, other, query] of [
    ["aperture", "2.8", "28", "ƒ/2,8"], ["shutterSpeed", "1/250", "1250", "1/25"],
    ["iso", "800", "1250", "80"], ["focalLength", "3.5", "35", "3.5mm"],
  ] as const) {
    const search = buildEntrySearch(field, [saved, other], []);
    if (field === "aperture") assert.deepEqual(search("f2.8").items.map((item) => item.name), [saved]);
    assert.deepEqual(search("").items.map((item) => item.name), [saved, other]);
    for (const term of [query, displayValue(field, saved)]) {
      assert.deepEqual(search(term).items.map((item) => item.name), [saved]);
    }
    assert.equal(search("999").kind, "empty");
  }
});
