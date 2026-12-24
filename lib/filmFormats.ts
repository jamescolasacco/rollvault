import type { CatalogEntry } from "./metadataSearch";

// The roll or sheet size and the area exposed by a camera are independent.
// A 120 roll can be used in anything from a 645 camera to a panoramic back.
const roll = (name: string, detail: string, ...aliases: string[]): CatalogEntry =>
  ({ name, detail, aliases: [detail, ...aliases] });
const sheetSizes = ["4×5", "8×10", "5×7", "11×14", "2¼×3¼", "3¼×4¼", "4×10", "8×20", "16×20", "20×24"];
const metricSheets = ["6.5×9", "9×12", "10×15", "13×18", "18×24", "24×30"];
const formats: CatalogEntry[] = [
  roll("35mm", "135", "35", "35 mm film", "135 cartridge", "full frame", "half frame"),
  roll("120", "Medium format", "120 film", "MF"),
  roll("220", "Medium format", "220 film", "MF"),
  roll("110", "Pocket", "Pocket Instamatic"),
  roll("127", "Roll film", "medium format", "vest pocket", "VP"),
  roll("126", "Instamatic"),
  roll("620", "Roll film", "medium format"),
  roll("APS", "IX240", "advanced photo system", "240"),
  ...sheetSizes.map((s) => roll(s + " in", "Sheet film", "large format", "LF", s.replace("×", "x"), s.split("×").reverse().join("x"))),
  ...metricSheets.map((s) => roll(s + " cm", "Sheet film", "large format", "LF", s.replace("×", "x"))),
  ...["116", "616", "118", "122", "130", "828", "Disc", "Minox 8×11", "Rapid", "70mm"]
    .map((name) => ({ name })),
  ...["Instax Mini", "Instax Square", "Instax Wide", "Polaroid i-Type", "Polaroid 600", "Polaroid SX-70",
    "Polaroid Go", "Polaroid Spectra", "Type 100 packfilm", "Type 80 packfilm", "Polaroid 8×10"]
    .map((name) => roll(name, "Instant")),
  ...["Super 8", "Double 8", "Single 8", "9.5mm", "16mm", "Super 16", "35mm cine", "65mm"]
    .map((name) => roll(name, "Cine", "motion picture")),
];

function formatKey(value: string) {
  return value.toLowerCase().replace(/\s/g, "").replace(/×/g, "x").replace(/(?:in|cm|")$/, "");
}

// The search labels work in both directions. Keep the dimensions separate from
// compatible film types so a saved 220 roll never gets tagged as 120 in search.
function frame(dimensions: string, types: string[], detail?: string, extra: string[] = [], name = dimensions) {
  const [size, unit] = dimensions.split(" ");
  const [a, b] = size.split("×");
  const reversed = b + "x" + a;
  const sizes = [dimensions, a + "x" + b, reversed, reversed + " " + unit, a + b, ...extra];
  const aliases = [...new Set([...types, ...sizes, ...(detail ? [detail] : [])])];
  return { name, types, sizes, aliases, detail: detail || types.join(" / ") };
}

const medium = ["120", "220", "620"];
const small = ["35mm", "135", "35"];
const frames = [
  frame("24×36 mm", small, "Full frame"),
  frame("18×24 mm", [...small, "Rapid"], "Half frame"),
  frame("24×65 mm", small, "Panorama", ["XPan"]),
  frame("24×24 mm", [...small, "Rapid"], "35mm square"),
  ...["24×30", "24×58", "24×72"].map((size) => frame(size + " mm", small, "35mm")),
  ...["6×4.5", "6×6", "6×7", "6×8", "6×9", "6×12", "6×17", "6×24"].map((size) =>
    frame(size + " cm", ["6×6", "6×7"].includes(size) ? [...medium, "70mm"] : medium,
      "120 / 220 / 620", ["medium format", "MF", size.replace(/[×.]/g, "")])),
  ...["4×3", "4×4", "4×6.5"].map((size) => frame(size + " cm", ["127"])),
  frame("13×17 mm", ["110"], "110", ["Pocket Instamatic"]),
  frame("28×28 mm", ["126"], "126", ["Instamatic"]),
  frame("8×11 mm", ["Minox 8×11", "Minox"], "Minox"),
  frame("28×40 mm", ["828"]),
  frame("6.5×11 cm", ["116", "616"]),
  frame("3¼×4¼ in", ["118"], "118", ["3.25x4.25", "4.25x3.25"]),
  frame("3¼×5½ in", ["122"], "122", ["3.25x5.5", "5.5x3.25"]),
  frame("2⅞×4⅞ in", ["130"], "130", ["2.875x4.875", "4.875x2.875"]),
  frame("8×10 mm", ["Disc"]),
  frame("16.7×25.1 mm", ["APS", "IX240", "240"], "Classic", [], "APS-C"),
  frame("16.7×30.2 mm", ["APS", "IX240", "240"], "High definition", [], "APS-H"),
  frame("9.5×30.2 mm", ["APS", "IX240", "240"], "Panoramic", [], "APS-P"),
  // Instant film uses the image area, excluding the print border.
  frame("62×46 mm", ["Instax Mini"]),
  frame("62×62 mm", ["Instax Square"]),
  frame("62×99 mm", ["Instax Wide"]),
  frame("78.94×76.8 mm", ["Polaroid 600", "Polaroid SX-70", "Polaroid i-Type"], "600 / SX-70 / i-Type", ["79x77", "77x79"]),
  frame("90×73 mm", ["Polaroid Spectra"]),
  frame("72×95 mm", ["Type 100 packfilm"]),
  frame("69×72 mm", ["Type 80 packfilm"]),
  frame("47×46 mm", ["Polaroid Go"]),
  // Common camera apertures. Alternative gates and custom crops remain editable.
  frame("5.79×4.01 mm", ["Super 8", "Single 8"]),
  frame("4.5×3.3 mm", ["Double 8", "Standard 8"], "Double 8"),
  frame("8.5×6.5 mm", ["9.5mm"], "9.5mm", ["Pathé Baby"]),
  frame("10.26×7.49 mm", ["16mm"], "Standard 16"),
  frame("12.52×7.41 mm", ["Super 16"]),
  frame("24.89×18.67 mm", ["35mm cine"], "Super 35 · 4 perf"),
  frame("52.63×23.01 mm", ["65mm"], "65mm · 5 perf"),
];

// Sheet formats already contain the size. Offer their dimensions in a blank
// frame search, without prompting for duplicate metadata after format selection.
const sheets = formats.filter((item) => item.detail === "Sheet film").map((item) =>
  frame(item.name, [item.name], "Sheet film", ["large format"]));
const all = [...frames, ...sheets];

const synonyms = new Map(Object.entries({
  "35": "35mm", "135": "35mm", "mediumformat": "120", "mf": "120", "standard8": "Double 8",
  "ix240": "APS", "240": "APS", "minox": "Minox 8×11",
}));
const byFormat = new Map(formats.map((entry) => [formatKey(entry.name), entry]));

function resolveFormat(value: string) {
  const key = formatKey(value);
  return byFormat.get(formatKey(synonyms.get(key) ?? value));
}

export const filmFormats: CatalogEntry[] = formats.map((entry) => ({
  ...entry,
  aliases: [...(entry.aliases ?? []), ...all.filter((f) => f.types.includes(entry.name)).flatMap((f) => f.sizes)],
}));

export function frameSizes(format: string | null): CatalogEntry[] {
  const selected = format && resolveFormat(format);
  if (!selected) return all;
  return frames.filter((entry) => entry.types.includes(selected.name)).map((entry) => ({
    ...entry,
    detail: entry.types.includes("120") ? "Medium format" : entry.detail,
    aliases: entry.aliases.filter((alias) =>
      !(alias === entry.detail && alias.includes(" / ")) &&
      (!entry.types.includes(alias) || resolveFormat(alias) === selected)),
  }));
}

// A size without a recorded format can be found by compatible format codes.
// If both are recorded, index only the photographer's actual film type.
const bySize = new Map(all.flatMap((entry) =>
  [entry.name, ...entry.sizes].map((label) => [formatKey(label), entry] as const)));

export function frameKeywords(format?: string | null, size?: string | null): string[] {
  const film = format && resolveFormat(format);
  const entry = size ? bySize.get(formatKey(size)) : film && film.detail === "Sheet film" ? bySize.get(formatKey(film.name)) : undefined;
  const terms = film ? [film.name, ...(film.aliases ?? []).filter((a) => !a.endsWith(" frame"))] : [];
  if (entry) {
    terms.push(entry.name, ...entry.sizes);
    if (!format) terms.push(...entry.types);
    if (entry.detail === "Full frame" || entry.detail === "Half frame") terms.push(entry.detail);
  }
  return [...new Set(terms)];
}

type FormatChoice = CatalogEntry & { filmFormat: string; frameSize: string | null };

// Search one list, but save the physical film and exposure area separately.
// Build aliases per pairing so "220 6x7" cannot select a 120 roll.
export const formatChoices: FormatChoice[] = formats.flatMap((format) => {
  const filmFormat = format.name;
  const dimensions = frames.filter((f) => f.types.includes(filmFormat));
  const common = [filmFormat, ...(format.aliases ?? [])].filter((a) => !a.endsWith(" frame"));
  const choices: FormatChoice[] = dimensions.map((size) => {
    const sizes = [size.name, ...size.sizes];
    const [a, b] = size.sizes[0].split(" ")[0].split("×").map(Number);
    const detail = size.detail.includes(" / ") || size.detail === filmFormat
      ? format.detail : size.detail;
    return {
      name: filmFormat + " · " + size.name,
      filmFormat, frameSize: size.name, detail,
      ratio: a && b ? Math.max(a, b) / Math.min(a, b) : undefined,
      aliases: [...common, ...sizes, ...(detail ? [detail] : []),
        ...sizes.map((s) => filmFormat + " " + s)],
    };
  });
  // Allow a roll with no known frame size. A sheet already includes its dimensions.
  choices.push({
    name: filmFormat, filmFormat, frameSize: null,
    detail: dimensions.length ? "Format only" : format.detail,
    aliases: common,
  });
  return choices;
});

const popular = ["35mm · 24×36 mm", "35mm · 18×24 mm", "120 · 6×4.5 cm", "120 · 6×6 cm",
  "120 · 6×7 cm", "120 · 6×9 cm", "4×5 in", "Instax Mini · 62×46 mm"];
const rank = (item: FormatChoice) => {
  const i = popular.indexOf(item.name);
  return i === -1 ? popular.length : i;
};
formatChoices.sort((a, b) => rank(a) - rank(b));

const preset = new Map(formatChoices.map((choice) => [choice.name, choice]));
// "120 film" names one format. "Instant" and "large format" cover several, so
// they are marked null and stay as typed.
const formatLabels = new Map<string, CatalogEntry | null>();
for (const format of formats) {
  for (const alias of format.aliases ?? []) {
    if (alias.endsWith(" frame")) continue;
    const key = formatKey(alias);
    formatLabels.set(key, formatLabels.has(key) && formatLabels.get(key) !== format ? null : format);
  }
}
const exactSize = new Map<string, FormatChoice>();
for (const choice of formatChoices) {
  for (const alias of choice.aliases ?? []) {
    const key = formatKey(alias);
    if (!formatLabels.has(key) && !exactSize.has(key)) exactSize.set(key, choice);
  }
}

export function formatSelection(text: string) {
  // Typing a format alone never assumes a gate. An explicitly selected pair
  // or a dimension like "6x7" carries both values, including on form submit.
  const format = resolveFormat(text) ?? formatLabels.get(formatKey(text));
  const choice = preset.get(text) ?? (!format ? exactSize.get(formatKey(text)) : undefined);
  return {
    filmFormat: choice?.filmFormat ?? format?.name ?? (text || null),
    frameSize: choice?.frameSize ?? null,
  };
}
