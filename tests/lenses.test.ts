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
  assert.equal(search("can").kind, "narrow");
  assert.equal(search("canon").kind, "catalog");
  assert.equal(search("50mm").kind, "narrow");
  assert.equal(search("fd 50").names[0], "Canon FD 50mm f/1.4");
  assert.ok(search("Canon EF 50 1.8").names.includes("Canon EF 50mm f/1.8 STM"));
  assert.ok(search("c35").names.includes("Konica Hexanon 38mm f/2.8 (C35)"));
});

test("large brands remain searchable and Ricoh results respect recently used lenses", () => {
  const search = buildLensSearch([]);
  const xr = "Ricoh XR Rikenon 50mm f/1.7";
  const gr = "Ricoh GR 28mm f/2.8 (GR1)";
  assert.ok(search("ricoh").names.length > 200);
  assert.ok(search("ricoh").names.slice(0, 3).includes(xr));
  assert.ok(search("sony").names.length > 50);
  for (const q of ["ricoh xr 50", "xr50 1.7", "rikenon 50 1.7", "ricoh 50mm f/1.7"]) {
    assert.ok(search(q).names.includes(xr), q);
  }
  assert.equal(search("gr1s").names[0], gr);
  assert.ok(search("rikenon p 55").names.includes("Ricoh Rikenon P 55mm f/1.2"));
  const recent = buildLensSearch([gr]);
  assert.deepEqual(recent("ricoh"), { kind: "recent", names: [gr] });
  assert.equal(recent("ricoh xr 50 1.7").names[0], xr);
});

test("an exact aperture ranks above longer stops with the same prefix", () => {
  const search = buildLensSearch([]);
  const results = search("ricoh 50mm f/2").names;
  assert.equal(results[0], "Ricoh XR Rikenon 50mm f/2");
  assert.ok(results.includes("Ricoh 50mm f/2.8 (35 Flex)"));
  assert.equal(search("ricoh 50mm f/2.8").names[0], "Ricoh 50mm f/2.8 (35 Flex)");
  assert.ok(search("50mm f2").names.slice(0, 3).every((name) => /50mm f\/2(?![.\d])/.test(name)));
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

test("7Artisans and TTArtisan searches support variant spellings and still and cine models", () => {
  const search = buildLensSearch([]);
  const dream = "7Artisans Dream 35mm T1.5";
  for (const query of ["7artisan", "7artisans", "7 artisans", "seven artisan", "7-artisans"]) {
    const result = search(query);
    assert.equal(result.kind, "catalog", query);
    assert.ok(result.names.includes(dream));
    assert.ok(result.names.includes("7Artisans M 50mm f/1.1"));
    assert.ok(result.names.every((name) => name.startsWith("7Artisans ")));
  }
  for (const query of ["7artisan35t1.5", "7 artisans 35 1.5", "35mm t/1.5 rf", "dream 35", "7a 35 cine"]) {
    assert.ok(search(query).names.includes(dream), query);
  }
  assert.ok(search("7artisan 35mm f1.2").names.includes("7Artisans 35mm f/1.2 II"));
  assert.deepEqual(search("7artisans 35 t1.05").names, ["7Artisans Vision 35mm T1.05"]);
  assert.ok(search("7artisans 35").names.every((name) => name.includes(" 35mm ")));
  assert.deepEqual(search("tt artisans"), search("TTArtisan"));
  assert.ok(search("ttartisan 35 1.4").names.includes("TTArtisan 35mm f/1.4 APS-C"));
  for (const brand of ["TTArtisan", "Meike", "Laowa", "Sirui", "Viltrox", "Brightin Star", "Pergear", "Thypoch"]) {
    assert.equal(search(brand).kind, "catalog", brand);
  }
});

test("only saved lenses show until the brand and model search stops matching them", () => {
  const saved = "7Artisans Hope 50mm T2.1";
  const search = buildLensSearch([saved]);
  assert.deepEqual(search("seven artisans"), { kind: "recent", names: [saved] });
  assert.deepEqual(search("7artisan super 35"), { kind: "recent", names: [saved] });
  assert.equal(search("7artisan 35").kind, "catalog");
  assert.deepEqual(search("7artisan 35 T1.5").names, ["7Artisans Dream 35mm T1.5"]);
  assert.equal(search("TTArtisans").kind, "catalog");
  assert.deepEqual(search("").names, [saved]);
});

test("catalog names are unique, sourced, searchable and fit new and edited rolls", () => {
  const search = buildLensSearch([]);
  const names = new Set<string>();
  assert.ok(catalog.lenses.length > 6500);
  for (const [name, source, ...aliases] of catalog.lenses) {
    assert.equal(typeof source, "number");
    assert.match(catalog.sources[Number(source)], /^https?:\/\//);
    assert.ok(aliases.every((a) => typeof a === "string" && a.trim()));
    assert.ok(typeof name === "string" && name.trim() === name && name.length <= 80);
    assert.match(name, /\dmm (?:f\/|T)\d/);
    const key = name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    assert.ok(!names.has(key), name);
    names.add(key);
    assert.equal(search(name).names[0], name);
  }
  for (const lens of ["7Artisans Dream 35mm T1.5", "Konica Hexanon 38mm f/2.8 (C35)", "my custom lens", "50mm f/1.4"]) {
    const form = new FormData();
    form.set("title", "My roll");
    form.set("lens", lens);
    const result = parseNewRoll(form);
    assert.ok("data" in result);
    assert.equal(result.data.lens, lens);
    assert.deepEqual(parseRollDetails({ lens }), { data: { lens } });
  }
});

test("digital systems rank native lenses while preserving recent and adapted choices", () => {
  const canon = buildLensSearch([], "Canon EOS R8");
  assert.equal(canon("rf28 2.8").names[0], "Canon RF 28mm f/2.8 STM");
  assert.equal(canon("canon 50mm f1.8").names[0], "Canon RF 50mm f/1.8 STM");
  assert.equal(canon("50 1.8").names[0], "Canon RF 50mm f/1.8 STM");
  assert.equal(canon("7artisan 35 t1.5").names[0], "7Artisans Dream 35mm T1.5");
  assert.ok(canon("canon fd50").names.length);
  assert.equal(buildLensSearch(["Canon EF 50mm f/1.8 STM"], "Canon EOS R8")("50 1.8").kind, "recent");
  assert.equal(buildLensSearch([], "Sony a7 IV")("50 1.8").names[0], "Sony FE 50mm f/1.8");
  assert.equal(buildLensSearch([], "Nikon Z6 III")("50 1.8").names[0], "Nikon Nikkor Z 50mm f/1.8 S");
  assert.match(buildLensSearch([], "Fujifilm X-T5")("35mm f1.4").names[0], /Fujinon XF/);
});
