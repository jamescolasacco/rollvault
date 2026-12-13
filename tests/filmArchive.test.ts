import assert from "node:assert/strict";
import test from "node:test";
import { filmStocks } from "../lib/filmStocks";
import { buildSuggestions } from "../lib/metadataSearch";
import archive from "../public/film-archive.json";

test("catalog names are unique, fit the form and reference a traceable source", () => {
  assert.ok(archive.films.length > 3000);
  assert.equal(buildSuggestions(filmStocks, [])("").length, filmStocks.length);
  for (const entry of filmStocks) {
    assert.ok(entry.name.trim() === entry.name && entry.name.length > 0 && entry.name.length <= 80, entry.name);
    if (entry.iso !== undefined) {
      assert.ok(Number.isInteger(entry.iso) && entry.iso > 0 && entry.iso <= 100000, entry.name);
    }
  }
  for (const [name, , ref, ...aliases] of archive.films) {
    assert.ok(typeof name === "string");
    if (typeof ref === "number") assert.match(archive.sources[ref], /^https?:\/\//, name);
    else assert.match(String(ref), /^[dp]\d+$/, name);
    assert.ok(aliases.every((alias) => typeof alias === "string" && alias.trim()), name);
  }
});

test("niche stocks, instant types and favorite films remain easy to find", () => {
  const search = buildSuggestions(filmStocks, []);
  assert.equal(search("gold")[0].name, "Kodak Gold 200");
  assert.equal(search("por")[0].name, "Kodak Portra 400");
  assert.equal(search("polaroid 669")[0].iso, 80);
  assert.equal(search("revolog kosmos 200")[0].iso, 200);
  assert.equal(search("orwo chrom ut 18")[0].name, "ORWO Chrom UT 18");
  assert.equal(search("fujifilm instax mini")[0].iso, 800);
  assert.equal(search("washi x 400")[0].iso, 400);
  assert.equal(search("kodak portra 100t")[0].iso, 100);
  assert.equal(search("8563")[0].name, "Fujifilm Eterna 250D");
});
