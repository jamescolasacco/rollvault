import type { Roll } from "@prisma/client";
import { frameKeywords } from "./filmFormats";

export type SuggestionField = "filmStock" | "filmFormat" | "frameSize" | "camera" | "lens" | "lab" | "sensorFormat";
export type MetadataHistory = Record<SuggestionField, string[]>;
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

// The vault already loads this user's rolls in most recently edited order.
export function recentMetadata(rolls: (Pick<Roll, Exclude<SuggestionField, "sensorFormat">> & { sensorFormat?: string | null })[]): MetadataHistory {
  function values(field: SuggestionField) {
    const seen = new Map<string, string>();
    for (const roll of rolls) {
      const name = roll[field]?.trim();
      if (name && name.length <= 80 && !seen.has(key(name))) seen.set(key(name), name);
      if (seen.size === 40) break;
    }
    return Array.from(seen.values());
  }
  return {
    filmStock: values("filmStock"), filmFormat: values("filmFormat"), frameSize: values("frameSize"),
    camera: values("camera"), lens: values("lens"), lab: values("lab"), sensorFormat: values("sensorFormat"),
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
