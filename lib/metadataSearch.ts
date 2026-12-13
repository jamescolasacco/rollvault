import type { Photo, Roll } from "@prisma/client";
import { frameKeywords } from "./filmFormats";

export type SuggestionField = "filmStock" | "filmFormat" | "frameSize" | "camera" | "lens" | "lab" | "sensorFormat";
type ExposureField = "aperture" | "shutterSpeed" | "focalLength";
type FormatPair = { name: string; filmFormat: string | null; frameSize: string | null };
export type MetadataHistory = Record<SuggestionField, string[]> &
  Partial<Record<ExposureField | "iso" | "filmCamera" | "digitalCamera" | "formatChoice", string[]>> &
  { formatPairs?: FormatPair[] };
export type CatalogEntry = {
  name: string;
  aliases?: string[];
  iso?: number;
  detail?: string;
  featured?: boolean;
  isDigital?: boolean;
  sensorFormat?: string;
  ratio?: number;
};
export type Suggestion = CatalogEntry & { recent: boolean };

// "ae1", "AE-1" and "ae 1" should find the same camera. Keep the original
// text for display and saving, including non-Latin custom names.
function words(text: string) {
  return text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/×/g, "x")
    .replace(/\+/g, " plus ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function key(text: string) {
  return words(text).replaceAll(" ", "") || text.trim().toLowerCase();
}

type SavedMetadata = Partial<Pick<Roll, SuggestionField | "iso" | "isDigital"> & Pick<Photo, ExposureField>>;
const HISTORY_LIMIT = 40;

// The vault supplies this owner's rolls and digital photos in recent-first order.
export function recentMetadata(rolls: SavedMetadata[]): MetadataHistory {
  function values(field: SuggestionField | "iso" | ExposureField, digital?: boolean) {
    const seen = new Map<string, string>();
    const max = field === "camera" || field === "lens" ? 120 : 80;
    const numeric = field === "aperture" || field === "shutterSpeed" || field === "focalLength";
    for (const roll of rolls) {
      if (digital !== undefined && Boolean(roll.isDigital) !== digital) continue;
      const name = roll[field]?.toString().trim();
      if (!name || name.length > max) continue;
      // Punctuation distinguishes 1/250s from 1250s and 3.5mm from 35mm.
      const id = numeric ? name : key(name);
      if (!seen.has(id)) seen.set(id, name);
      if (seen.size === HISTORY_LIMIT) break;
    }
    return Array.from(seen.values());
  }

  // Keep each saved pair intact. The same gate can belong to different film
  // formats, and the dimensions of a custom back cannot be inferred from a label.
  const pairs = new Map<string, FormatPair>();
  for (const roll of rolls) {
    if (roll.isDigital) continue;
    const filmFormat = roll.filmFormat?.trim() || null;
    const frameSize = roll.frameSize?.trim() || null;
    const name = frameSize ? (filmFormat ?? "Frame") + " · " + frameSize : filmFormat;
    if (!name || (filmFormat?.length ?? 0) > 80 || (frameSize?.length ?? 0) > 80) continue;
    const id = name.toLowerCase().replace(/×/g, "x").replace(/\s/g, "");
    if (!pairs.has(id)) pairs.set(id, { name, filmFormat, frameSize });
    if (pairs.size === HISTORY_LIMIT) break;
  }
  const formatPairs = Array.from(pairs.values());
  return {
    filmStock: values("filmStock", false), filmFormat: values("filmFormat", false), frameSize: values("frameSize", false),
    formatPairs, formatChoice: formatPairs.map((pair) => pair.name),
    camera: values("camera"), filmCamera: values("camera", false), digitalCamera: values("camera", true),
    lens: values("lens"), lab: values("lab", false), sensorFormat: values("sensorFormat"),
    iso: values("iso"), aperture: values("aperture"), shutterSpeed: values("shutterSpeed"), focalLength: values("focalLength"),
  };
}

// Build once per field. The menu never needs to query a server as you type.
export function buildSuggestions(catalog: CatalogEntry[], recent: string[], field?: SuggestionField | "formatChoice") {
  const dimensions = field === "frameSize" || field === "filmFormat" || field === "formatChoice";
  const byName = new Map(catalog.map((item) => [key(item.name), item]));
  const entries: Suggestion[] = [];
  for (const name of recent) {
    const id = key(name);
    entries.push({ ...(byName.get(id) ?? { name }), recent: true });
    byName.delete(id);
  }
  for (const item of byName.values()) entries.push({ ...item, recent: false });

  const index = entries.map((item) => {
    const names = [item.name, ...(item.aliases ?? [])].map(words);
    // Match at any word boundary even when a model number spans punctuation.
    // For example OM1 should prefer OM-1 over a partial match in "Zoom 110".
    const suffixes = names.flatMap((name) => {
      const parts = name.split(" ");
      return parts.map((_, i) => parts.slice(i).join(""));
    });
    const terms = [...names, ...suffixes];
    if (item.iso) terms.push(String(item.iso), "iso" + item.iso);
    return { item, suffixes, terms, exact: dimensions ? names.map((n) => n.replaceAll(" ", "")) : [] };
  });

  return (query: string): Suggestion[] => {
    const normalized = words(query);
    if (!normalized) return query.trim() ? [] : entries;
    const compact = normalized.replaceAll(" ", "");
    // Prefer complete format codes and dimensions over coincidental digit runs.
    // For example, 126 is a cartridge, and 6x7 is not a partial match for 10.26x7.49.
    if (dimensions) {
      const exact = index.filter((entry) => entry.exact.includes(compact));
      if (exact.length) return exact.map(({ item }) => item);
    }
    const tokens = normalized.split(" ");
    const matches: { item: Suggestion; score: number }[] = [];
    for (const { item, suffixes, terms } of index) {
      let score;
      if (suffixes[0] === compact) score = 6;
      else if (suffixes.includes(compact)) score = 4;
      else if (suffixes.some((name) => name.startsWith(compact))) score = 3;
      else if (tokens.every((token) => terms.some((term) => term.startsWith(token)))) score = 2;
      else if (!dimensions && compact.length >= 3 && tokens.every((token) => terms.some((term) => term.includes(token)))) score = 1;
      else continue;
      // Popular stocks should surface for short queries like "gold", ahead
      // of obscure labels that happen to end with that word.
      if (score >= 3 && score <= 4 && item.featured) score += 1;
      matches.push({ item, score });
    }
    // Stable sort keeps recent entries first within the same match quality.
    return matches.sort((a, b) => b.score - a.score).map(({ item }) => item);
  };
}

type SearchableRoll = Pick<Roll, "title"> &
  Partial<Pick<Roll, SuggestionField | "description" | "iso" | "isDigital">> & { photoKeywords?: string[] };

export function rollKeywords(roll: SearchableRoll) {
  const capture = roll.isDigital
    ? ["digital", roll.sensorFormat, ...(roll.photoKeywords ?? [])]
    : ["film", "analog", roll.filmStock, roll.filmFormat, roll.frameSize, roll.lab,
      ...frameKeywords(roll.filmFormat, roll.frameSize)];
  return [...capture, roll.camera, roll.lens, roll.iso && `ISO ${roll.iso}`]
    .filter((value): value is string => Boolean(value));
}

export function matchesRollSearch(roll: SearchableRoll, query: string) {
  const values = [roll.title, roll.description ?? "", ...rollKeywords(roll)];
  const needle = words(query);
  if (!needle) return values.some((value) => value.includes(query.trim()));
  if (needle === "film" || needle === "analog") return !roll.isDigital;
  if (needle === "digital") return Boolean(roll.isDigital);
  const fields = values.map(key);
  return needle.split(" ").every((token) => fields.some((field) => field.includes(token)));
}
