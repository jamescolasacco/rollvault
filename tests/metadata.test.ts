import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { filmCameras } from "../lib/filmCameras";
import archive from "../lib/filmCameraArchive.json";
import { filmFormats, frameSizes } from "../lib/filmFormats";
import { filmStocks } from "../lib/filmStocks";
import { buildSuggestions, matchesRollSearch, recentMetadata, rollKeywords, vaultSearchScore } from "../lib/metadataSearch";
import { parseNewRoll, parseRollDetails } from "../lib/rollDetails";
import { setupDatabase } from "./database";

test("model numbers, regional names, film codes and box speeds are searchable", () => {
  const films = buildSuggestions(filmStocks, []);
  const cameras = buildSuggestions(filmCameras, []);
  assert.equal(films("por")[0]?.name, "Kodak Portra 400");
  assert.equal(films("kentmere400")[0]?.name, "Kentmere Pan 400");
  assert.equal(films("400tx")[0]?.name, "Kodak Tri-X 400");
  assert.equal(films("HP5+")[0]?.iso, 400);
  assert.equal(films("ilford hp5 400")[0]?.name, "Ilford HP5 Plus");
  assert.equal(films("cinestill bwxx")[0]?.iso, undefined);
  assert.equal(cameras("ae1")[0]?.name, "Canon AE-1");
  assert.equal(buildSuggestions(filmCameras, ["Canon AE-1 Program"])("ae1")[0]?.name, "Canon AE-1");
  assert.equal(cameras("c35el")[0]?.name, "Konica C35 E&L");
  assert.equal(cameras("").length, filmCameras.length);
  assert.equal(films("").length, filmStocks.length);
  assert.equal(cameras("konica c35el")[0]?.name, "Konica C35 E&L");
  assert.equal(cameras("OM1")[0]?.name, "Olympus OM-1");
  assert.equal(cameras("stylus epic")[0]?.name, "Olympus Mju II");
  assert.equal(cameras("pc35 af")[0]?.name, "Pentax PC35AF");
  assert.equal(cameras("lc-a")[0]?.name, "Lomo LC-A");
  assert.equal(cameras("lc-a+")[0]?.name, "Lomo LC-A+");
  assert.deepEqual(cameras("my handmade camera"), []);
});

test("Ricoh model codes and regional names stay distinct across the camera archive", () => {
  const cameras = buildSuggestions(filmCameras, ["Ricoh XR-10M", "Ricoh KR-10"]);
  for (const q of ["xr10", "xr-10", "xr 10", "ricoh xr 10", "Ricoh XR-10", "kr10x"]) {
    assert.equal(cameras(q)[0].name, "Ricoh XR-10", q);
  }
  assert.equal(cameras("xr10m")[0].name, "Ricoh XR-10M");
  assert.equal(cameras("kr10")[0].name, "Ricoh KR-10");
  assert.equal(cameras("sears ks1000")[0].name, "Ricoh XR-1");
  assert.equal(cameras("ricoh gr1")[0].name, "Ricoh GR1");
  assert.ok(cameras("ricoh").length > 200);
  assert.ok(filmCameras.length > 7000);
  assert.equal(cameras("").length, filmCameras.length);
  for (const [name, source, ...aliases] of archive.cameras) {
    assert.ok(typeof name === "string" && name.trim() === name && name.length <= 80 && name);
    assert.equal(typeof source, "number");
    assert.match(archive.sources[Number(source)], /^https?:\/\//);
    assert.ok(aliases.every((a) => typeof a === "string" && a.trim()));
  }
});

test("film format suggestions recognize aliases and narrow the available frame sizes", () => {
  const formats = buildSuggestions(filmFormats, []);
  assert.equal(formats("135")[0]?.name, "35mm");
  assert.equal(formats("4x5")[0]?.name, "4×5 in");
  const medium = buildSuggestions(frameSizes("120"), []);
  assert.equal(medium("6x7")[0]?.name, "6×7 cm");
  assert.equal(medium("645")[0]?.name, "6×4.5 cm");
  assert.deepEqual(medium("half frame"), []);
  const small = buildSuggestions(frameSizes("35 mm"), []);
  assert.equal(small("half frame")[0]?.name, "18×24 mm");
  assert.equal(small("36x24")[0]?.name, "24×36 mm");
  assert.deepEqual(small("6x7"), []);
  assert.deepEqual(frameSizes("135"), frameSizes("35mm"));
  assert.deepEqual(frameSizes("4×5 in"), []);
  assert.deepEqual(frameSizes("Instax Mini").map((size) => size.name), ["62×46 mm"]);
  assert.deepEqual(frameSizes("custom format"), frameSizes(null));
});

test("recent suggestions retain catalog data, custom names and account boundaries", () => {
  const row = {
    filmFormat: "120", frameSize: "6×6 cm", filmStock: "Kodak Portra 800",
    camera: "Canon AE-1", lens: "50mm", lab: " Café Lab ",
  };
  const history = recentMetadata([row, { ...row, frameSize: "6x6 cm", camera: "canon ae1", lab: "Other" }]);
  assert.deepEqual(history.filmFormat, ["120"]);
  assert.deepEqual(history.frameSize, ["6×6 cm"]);
  assert.deepEqual(history.camera, ["Canon AE-1"]);
  const films = buildSuggestions(filmStocks, history.filmStock)("por");
  assert.equal(films[0].iso, 800);
  assert.equal(films.filter((item) => item.name === row.filmStock).length, 1);
  assert.equal(buildSuggestions([], history.lab)("cafe")[0]?.name, "Café Lab");
  assert.deepEqual(buildSuggestions([], recentMetadata([]).lab)("cafe"), []);
});

test("roll searches match multiple fields, punctuation and non-Latin names", () => {
  const roll = {
    title: "京都", camera: "Canon AE-1", filmStock: "Kodak Tri-X 400", iso: 400, lens: "50mm f/1.8",
    filmFormat: "120", frameSize: "6×7 cm",
  };
  assert.ok(matchesRollSearch(roll, "ae1 tri x ISO400"));
  assert.ok(matchesRollSearch(roll, "京都 50mm f1.8"));
  assert.ok(matchesRollSearch(roll, "120 6x7"));
  assert.ok(!matchesRollSearch(roll, "120 6x6"));
  assert.ok(!matchesRollSearch(roll, "nikon 400"));
});

test("vault search can't assemble a query from scattered letters in photo metadata", () => {
  const camera = "Canon EOS M50 Mark II";
  const photoKeywords = ["Canon EOS M50m2", camera, "Canon EF-M 15-45mm f/3.5-6.3 IS STM",
    "APS-C", "2024-07-06", "ISO 100", "Canon EF 50mm f/1.8 STM", "ISO 200", "ISO 400"];
  for (const title of ["Around SF", "Streets of Lisbon", "Amsterdam Street"]) {
    const roll = { title, isDigital: true, sensorFormat: "APS-C", camera, photoKeywords };
    const keywords = [title, "roll", camera, ...rollKeywords(roll)];
    for (const query of ["kreastsofsts", "cmmf", "m50 nikon", "dsf", "canoniso", "privateid"]) {
      assert.equal(vaultSearchScore("/vault/rolls/privateid", query, keywords), 0, query);
      assert.equal(matchesRollSearch(roll, query), false, query);
    }
    for (const query of ["CANON m50", "aps-c iso400", "m50m2", "EFM 15-45", "2024-07-06", "digital"]) {
      assert.ok(vaultSearchScore("/vault/rolls/id", query, keywords) > 0, query);
      assert.ok(matchesRollSearch(roll, query), query);
    }
  }
});

test("vault palette prioritizes titles and searches only visible command labels and item fields", () => {
  const score = (title: string, query: string) =>
    vaultSearchScore("/vault/rolls/id", query, [title, "roll", "Fujifilm X-T5", "digital", "ISO 400"]);
  assert.ok(score("Fuji", "fuji") > score("Fuji sunrise", "fuji"));
  assert.ok(score("Mt Fuji", "fuji") > score("Kyoto", "fuji"));
  assert.ok(score("Kyoto", "kyoto iso400") > 0);
  assert.equal(score("Kyoto", "film"), 0);
  assert.equal(score("Kyoto", "   "), 1);
  assert.equal(score("Kyoto", "???"), 0);
  assert.equal(vaultSearchScore("New roll", "nrl", []), 0);
  assert.ok(vaultSearchScore("New roll", "new ro") > 0);
  const archive = ["Café 京都", "archive", "Archive"];
  assert.ok(vaultSearchScore("/vault/archives/id", "cafe 京都", archive) > 0);
  assert.equal(vaultSearchScore("/vault/archives/id", "cfe", archive), 0);
  assert.equal(vaultSearchScore("/vault/archives/id", "vault", archive), 0);
});

test("new rolls allow title only, reject invalid metadata and ignore forged ownership", () => {
  const form = new FormData();
  form.set("title", "Road trip");
  form.set("userId", "another-user");
  const result = parseNewRoll(form);
  assert.ok("data" in result);
  assert.equal(result.data.title, "Road trip");
  assert.equal(result.data.filmFormat, null);
  assert.equal(result.data.frameSize, null);
  assert.equal(result.data.iso, null);
  assert.equal(result.data.showOnProfile, true);
  assert.ok(!("userId" in result.data));
  for (const [name, value] of [["camera", "x".repeat(81)], ["iso", "200.5"], ["dateDeveloped", "2026-02-29"]]) {
    form.set(name, value);
    assert.ok("error" in parseNewRoll(form));
    form.delete(name);
  }
});

test("format and frame size accept custom text and reject invalid values", () => {
  for (const field of ["filmFormat", "frameSize"]) {
    const form = new FormData();
    form.set("title", "Pinhole");
    form.set(field, "x".repeat(81));
    assert.ok("error" in parseNewRoll(form));
    assert.ok("error" in parseRollDetails({ [field]: 120 }));
    assert.ok("error" in parseRollDetails({ [field]: "x".repeat(81) }));
    const custom = "x".repeat(80);
    assert.deepEqual(parseRollDetails({ [field]: ` ${custom} ` }), { data: { [field]: custom } });
  }
});

test("creating and editing a roll persists free text and intentional ISO overrides", async (t) => {
  await setupDatabase(t);
  const load = createRequire(import.meta.url);
  t.mock.method(load("next-auth/next"), "getServerSession", async () => ({ user: { id: "owner" } }));
  t.mock.method(load("next/cache"), "revalidatePath", () => {});
  const { prisma } = await import("../lib/prisma");
  const { createRoll } = await import("../app/actions/roll");
  const { PATCH } = await import("../app/api/rolls/[id]/route");
  try {
    await prisma.user.create({ data: {
      id: "owner", username: "owner", email: "test@example.com", emailVerified: true, password: "stub",
    } });
    const form = new FormData();
    const details = {
      title: "Travel", filmStock: "Kentmere Pan 400", camera: "Konica C35 E&L",
      filmFormat: "35mm", frameSize: "24×36 mm",
      iso: "800", lens: "My lens", lab: "Home", dateDeveloped: "2026-02-08", showOnProfile: "false",
    };
    for (const [field, value] of Object.entries(details)) form.set(field, value);
    await assert.rejects(createRoll(null, form), /NEXT_REDIRECT/);
    const saved = await prisma.roll.findFirstOrThrow();
    assert.equal(saved.userId, "owner");
    assert.equal(saved.showOnProfile, false);
    assert.equal(saved.iso, 800);
    assert.equal(saved.camera, details.camera);
    assert.equal(saved.filmStock, details.filmStock);
    assert.equal(saved.filmFormat, details.filmFormat);
    assert.equal(saved.frameSize, details.frameSize);
    assert.equal(saved.lens, details.lens);
    assert.equal(saved.lab, details.lab);
    assert.equal(saved.dateDeveloped?.toISOString().slice(0, 10), details.dateDeveloped);
    const patch = async (fields: Record<string, unknown>) => {
      const response = await PATCH(new Request("http://localhost", {
        method: "PATCH", body: JSON.stringify(fields),
      }), { params: Promise.resolve({ id: saved.id }) });
      assert.equal(response.status, 200);
      return prisma.roll.findUniqueOrThrow({ where: { id: saved.id } });
    };
    const updated = await patch({ filmStock: "Hand-rolled stock", camera: "", iso: 50 });
    assert.equal(updated.filmStock, "Hand-rolled stock");
    assert.equal(updated.iso, 50);
    assert.equal(updated.camera, null);
    assert.equal(updated.lens, details.lens);
    assert.equal(updated.filmFormat, details.filmFormat);
    assert.equal(updated.frameSize, details.frameSize);
    const resized = await patch({ filmFormat: " 120 ", frameSize: "6×7 cm" });
    assert.equal(resized.filmFormat, "120");
    assert.equal(resized.frameSize, "6×7 cm");
    const formatOnly = await patch({ frameSize: "" });
    assert.equal(formatOnly.filmFormat, "120");
    assert.equal(formatOnly.frameSize, null);
    const cleared = await patch({ filmFormat: null });
    assert.equal(cleared.filmFormat, null);
    assert.equal(cleared.frameSize, null);
    assert.equal(saved.isDigital, false);
    const camera = "Canon EOS R8";
    const digital = await patch({ isDigital: true, previousIsDigital: false, camera,
      sensorFormat: "Full frame", dateTaken: "2025-11-01" });
    assert.equal(digital.isDigital, true);
    assert.equal(digital.filmStock, null);
    assert.equal(digital.dateDeveloped, null);
    assert.equal(digital.lab, null);
    assert.equal(digital.dateTaken?.toISOString().slice(0, 10), "2025-11-01");
    for (const [fields, status] of [[{ previousIsDigital: false, isDigital: false }, 409], [{ filmStock: "Gold" }, 400]] as const) {
      const response = await PATCH(new Request("http://localhost", {
        method: "PATCH", body: JSON.stringify(fields),
      }), { params: Promise.resolve({ id: saved.id }) });
      assert.equal(response.status, status);
    }
    const exported = await patch({ dateDeveloped: "2025-11-12" });
    assert.deepEqual(exported.dateDeveloped, new Date("2025-11-12"));
    assert.deepEqual(exported.dateTaken, digital.dateTaken);
    const renamed = await patch({ isDigital: true, title: "Street" });
    assert.equal(renamed.sensorFormat, "Full frame");
    assert.deepEqual(renamed.dateDeveloped, exported.dateDeveloped);
    assert.equal((await patch({ isDigital: true, dateDeveloped: null })).dateDeveloped, null);
    await patch({ isDigital: true, dateDeveloped: "2025-12-01" });
    const film = await patch({ isDigital: false, filmFormat: "120" });
    assert.equal(film.dateDeveloped, null);
    assert.equal(film.dateTaken, null);
    assert.equal(film.sensorFormat, null);
    assert.equal(film.filmFormat, "120");
  } finally {
    await prisma.$disconnect();
  }
});

test("frame size and format search accept film codes, mixed queries and either orientation", () => {
  const sizes = buildSuggestions(frameSizes(null), [], "frameSize");
  const formats = buildSuggestions(filmFormats, [], "filmFormat");
  const names = (q: string) => sizes(q).map((s) => s.name);
  assert.deepEqual(names("35"), names("135"));
  assert.deepEqual(names("35 mm"), names("135"));
  assert.deepEqual(names("35"), frameSizes("35mm").map((s) => s.name));
  assert.ok(names("35").includes("24×65 mm"));
  assert.ok(names("35").includes("18×24 mm"));
  assert.deepEqual(names("35 half"), ["18×24 mm"]);
  assert.deepEqual(names("120"), frameSizes("120").map((s) => s.name));
  assert.deepEqual(names("120"), names("220"));
  assert.deepEqual(names("120"), names("620"));
  assert.deepEqual(names("120 6x7"), ["6×7 cm"]);
  assert.deepEqual(names("6 x 7"), ["6×7 cm"]);
  assert.deepEqual(names("7×6"), ["6×7 cm"]);
  assert.deepEqual(names("645"), ["6×4.5 cm"]);
  assert.deepEqual(names("36x24"), ["24×36 mm"]);
  assert.deepEqual(names("126"), ["28×28 mm"]);
  assert.deepEqual(names("110"), ["13×17 mm"]);
  assert.deepEqual(names("APS"), ["APS-C", "APS-H", "APS-P"]);
  assert.deepEqual(names("30.2x16.7"), ["APS-H"]);
  assert.deepEqual(names("instax mini"), ["62×46 mm"]);
  assert.deepEqual(names("4x5"), ["4×5 in"]);
  assert.deepEqual(names("super 8"), ["5.79×4.01 mm"]);
  assert.ok(formats("6x6").some((entry) => entry.name === "120"));
  assert.equal(formats("36x24")[0]?.name, "35mm");
  assert.equal(formats("4x5")[0]?.name, "4×5 in");
  assert.deepEqual(frameSizes("35"), frameSizes("135"));
  assert.deepEqual(frameSizes("constructor"), frameSizes(null));
  assert.deepEqual(buildSuggestions(frameSizes("35mm"), [], "frameSize")("120"), []);
  assert.deepEqual(buildSuggestions(frameSizes("220"), [], "frameSize")("120"), []);
});

test("roll searches use compatible format codes and respect actual saved metadata", () => {
  const medium = { title: "Lake", frameSize: "6×4.5 cm" };
  const small = { title: "Lake", filmFormat: "35mm", frameSize: "24×36 mm" };
  assert.ok(matchesRollSearch(medium, "120"));
  assert.ok(matchesRollSearch(medium, "645"));
  assert.ok(matchesRollSearch(medium, "4.5x6"));
  assert.ok(matchesRollSearch(small, "135 36x24"));
  assert.ok(matchesRollSearch(small, "full frame"));
  assert.ok(!matchesRollSearch(small, "half frame"));
  assert.ok(!matchesRollSearch({ ...medium, filmFormat: "220" }, "120"));
  assert.ok(!matchesRollSearch({ title: "Lake", filmFormat: "120" }, "6x6"));
});
