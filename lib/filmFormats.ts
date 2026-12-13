import type { CatalogEntry } from "./metadataSearch";

// The roll or sheet size and the area exposed by a camera are independent.
// A 120 roll can be used in anything from a 645 camera to a panoramic back.
const roll = (name: string, detail: string, ...aliases: string[]): CatalogEntry =>
  ({ name, detail, aliases: [detail, ...aliases] });
const sheetSizes = ["4×5", "8×10", "5×7", "11×14", "2¼×3¼", "3¼×4¼", "4×10", "8×20", "16×20", "20×24"];
const metricSheets = ["6.5×9", "9×12", "10×15", "13×18", "18×24", "24×30"];
export const filmFormats: CatalogEntry[] = [
  roll("35mm", "135", "35 mm film", "135 cartridge", "full frame", "half frame"),
  roll("120", "Medium format", "120 film", "MF"),
  roll("220", "Medium format", "220 film", "MF"),
  roll("110", "Pocket", "Pocket Instamatic"),
  roll("127", "Roll film", "medium format", "vest pocket", "VP"),
  roll("126", "Instamatic"),
  roll("620", "Roll film", "medium format"),
  roll("APS", "IX240", "advanced photo system", "240"),
  ...sheetSizes.map((s) => roll(s + " in", "Sheet film", "large format", "LF", s.split("×").reverse().join("x"))),
  ...metricSheets.map((s) => roll(s + " cm", "Sheet film", "large format", "LF")),
  ...["116", "616", "118", "122", "130", "828", "Disc", "Minox 8×11", "Rapid", "70mm"]
    .map((name) => ({ name })),
  ...["Instax Mini", "Instax Square", "Instax Wide", "Polaroid i-Type", "Polaroid 600", "Polaroid SX-70",
    "Polaroid Go", "Polaroid Spectra", "Type 100 packfilm", "Type 80 packfilm", "Polaroid 8×10"]
    .map((name) => roll(name, "Instant")),
  ...["Super 8", "Double 8", "Single 8", "9.5mm", "16mm", "Super 16", "35mm cine", "65mm"]
    .map((name) => roll(name, "Cine", "motion picture")),
];

const medium = ["6×4.5", "6×6", "6×7", "6×8", "6×9", "6×12", "6×17", "6×24"].map((name) =>
  roll(name + " cm", "Medium format", name.replace(/[×.]/g, ""), name.split("×").reverse().join("x")));
const small = [
  roll("24×36 mm", "Full frame", "36x24", "full frame", "35mm"),
  roll("18×24 mm", "Half frame", "24x18", "half frame", "35mm"),
  roll("24×65 mm", "Panorama", "65x24", "XPan"),
  ...["24×24", "24×30", "24×58", "24×72"].map((size) => ({ name: size + " mm" })),
];
const other: CatalogEntry[] = [
  ...["4×3", "4×4", "4×6.5"].map((size) => roll(size + " cm", "127")),
  roll("13×17 mm", "110"), roll("28×28 mm", "126"), roll("8×11 mm", "Minox"),
  roll("28×40 mm", "828"), roll("6.5×11 cm", "116 / 616"),
  ...["APS-C", "APS-H", "APS-P"].map((name) => ({ name })),
];
const all = [...small, ...medium, ...other];

function formatKey(value: string) {
  return value.toLowerCase().replace(/\s/g, "").replace(/×/g, "x").replace(/(?:in|cm|")$/, "");
}

export function frameSizes(format: string | null): CatalogEntry[] {
  const value = formatKey(format ?? "");
  if (!value) return all;
  if (["120", "220", "620", "mediumformat"].includes(value)) return medium;
  if (["35mm", "135"].includes(value)) return small;
  if (value === "rapid") return small.filter((s) => ["24×24 mm", "18×24 mm"].includes(s.name));
  if (value === "aps") return other.filter((entry) => entry.name.startsWith("APS"));
  const matches = other.filter((entry) => entry.detail?.split(" / ").some((label) =>
    formatKey(label) === (value === "minox8x11" ? "minox" : value)));
  if (matches.length) return matches;
  // On sheets and instant film the format already describes the size.
  return filmFormats.some((entry) => formatKey(entry.name) === value) ? [] : all;
}
