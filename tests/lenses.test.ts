import test from "node:test";
import assert from "node:assert/strict";
import { buildLensSearch } from "../lib/lensSearch";
import catalog from "../lib/filmLenses.json";
import { parseNewRoll, parseRollDetails } from "../lib/rollDetails";

test("lens suggestions stay in the current vault until all recent matches run out", () => {
  const recent = ["my old zoom", "canon FD 50mm f/1.4", "50mm f/1.8", "Canon EF 85mm f/1.8 USM"];
  const search = buildLensSearch(recent);
  assert.deepEqual(search(""), { kind: "recent", names: recent });
  assert.deepEqual(search("  "), search(""));
  assert.deepEqual(search("c").names, [recent[1], recent[3]]);
  assert.deepEqual(search("50mm").names, [recent[1], recent[2]]);
  assert.deepEqual(search("canon fd 50"), { kind: "recent", names: [recent[1]] });
  assert.deepEqual(search("my o").names, [recent[0]]);
  assert.equal(search("canon fd50 f1.8").kind, "catalog");
  assert.deepEqual(search("canon fd50").names, [recent[1]]);
  assert.deepEqual(buildLensSearch([])("my old zoom").names, []);
});

test("an empty lens history never opens the full catalog and broad terms require refinement", () => {
  const search = buildLensSearch([]);
  for (const q of ["", " ", "-", " ... ", "a", "FD", "35", "c..y", "no such model"]) {
    assert.deepEqual(search(q), { kind: "empty", names: [] });
  }
  assert.equal(search("canon").kind, "narrow");
  assert.equal(search("50mm").kind, "narrow");
  assert.equal(search("fd 50").names[0], "Canon FD 50mm f/1.4");
  assert.ok(search("Canon EF 50 1.8").names.includes("Canon EF 50mm f/1.8 STM"));
  assert.ok(search("c35").names.includes("Konica Hexanon 38mm f/2.8 (C35)"));
});

test("model codes, aliases, shorthand, numbers and accents narrow real film lenses", () => {
  const search = buildLensSearch([]);
  for (const [query, name] of [
    ["nfd50 1:1.8", "Canon New FD 50mm f/1.8"],
    ["helios 44-2", "Helios-44-2 58mm f/2"],
    ["nikon ais 50 f1.4", "Nikon AI-S Nikkor 50mm f/1.4"],
    ["pentax 67 105", "SMC Pentax 67 105mm f/2.4"],
    ["summicron 50", "Leica Summicron-M 50mm f/2"],
    ["voigtlander color skopar 35", "Voigtländer Color-Skopar 35mm f/2.5 P II VM"],
    ["zuiko 50 1,8", "Olympus OM Zuiko Auto-S 50mm f/1.8"],
  ]) {
    assert.ok(search(query).names.includes(name), query);
    assert.deepEqual(buildLensSearch([name])(query), { kind: "recent", names: [name] });
  }
});

test("catalog names are unique, sourced, searchable and fit new and edited rolls", () => {
  const search = buildLensSearch([]);
  const names = new Set<string>();
  assert.ok(catalog.lenses.length > 2000);
  for (const [name, source, ...aliases] of catalog.lenses) {
    assert.equal(typeof source, "number");
    assert.match(catalog.sources[Number(source)], /^https?:\/\//);
    assert.ok(aliases.every((a) => typeof a === "string" && a.trim()));
    assert.ok(typeof name === "string" && name.trim() === name && name.length <= 80);
    assert.match(name, /\dmm f\/\d/);
    const key = name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    assert.ok(!names.has(key), name);
    names.add(key);
    assert.ok(search(name).names.includes(name), name);
  }
  for (const lens of ["Konica Hexanon 38mm f/2.8 (C35)", "my custom lens", "50mm f/1.4"]) {
    const form = new FormData();
    form.set("title", "My roll");
    form.set("lens", lens);
    const result = parseNewRoll(form);
    assert.ok("data" in result);
    assert.equal(result.data.lens, lens);
    assert.deepEqual(parseRollDetails({ lens }), { data: { lens } });
  }
});
