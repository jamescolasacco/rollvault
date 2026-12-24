import { buildLensSearch } from "./lensSearch";
import { buildSuggestions, type CatalogEntry, type SuggestionField } from "./metadataSearch";

export type EntryField = SuggestionField | "formatChoice" | "iso" | "aperture" | "shutterSpeed" | "focalLength";
export type Entry = CatalogEntry & { recent?: boolean };
type Result = {
  kind: "empty" | "recent" | "catalog" | "narrow";
  items: Entry[];
  canSearchAll?: boolean;
};
const empty: Result = { kind: "empty", items: [] };

// Reuse only the public catalog indexes. Each field has its own short-lived
// search for saved entries, which must never be shared between accounts.
const catalogs = new WeakMap<CatalogEntry[], ReturnType<typeof buildSuggestions>>();

export function displayValue(field: EntryField, name: string) {
  switch (field) {
    case "aperture": return "f/" + name;
    case "shutterSpeed": return name + "s";
    case "focalLength": return name + " mm";
    case "iso": return "ISO " + name;
    default: return name;
  }
}

function enoughInput(field: EntryField, query: string) {
  const text = query.replace(/[^\p{L}\p{N}]/gu, "");
  if (text.length < 2) return false;
  // Two-character codes are common for bodies (R8, F3), gates (35)
  // and sensors (FX). Don't force users to spell out a longer name.
  return text.length >= 3 || (field === "camera" && (/\d/.test(text) || /^(?:gr|om|fm|fe|xa|rx|rt|xt)$/i.test(text))) ||
    (field !== "camera" && field !== "filmStock" && field !== "lens");
}

export function buildEntrySearch(field: EntryField, recent: string[], catalog: CatalogEntry[], camera?: string | null) {
  if (field === "lens") {
    const search = buildLensSearch(recent, camera);
    const all = buildLensSearch([], camera);
    return (query: string, full = false): Result => {
      const result = (full ? all : search)(query);
      return {
        kind: result.kind, items: result.names.map((name) => ({ name })),
        canSearchAll: result.kind === "recent" && enoughInput(field, query),
      };
    };
  }

  if (field === "iso" || field === "shutterSpeed" || field === "aperture" || field === "focalLength") {
    // Preserve decimals and slashes. 1/250 is not 1250 and f/2.8 is not f/28.
    const clean = (s: string) => s.toLowerCase().replace(/\s/g, "").replace(",", ".").replace("ƒ", "f");
    return (query: string): Result => {
      // People write apertures as f/2.8 and f2.8.
      const text = field === "aperture" ? clean(query).replace(/^f\/?/, "") : clean(query);
      const items = recent.filter((name) => name.startsWith(text) || clean(displayValue(field, name)).startsWith(text))
        .map((name) => ({ name }));
      return items.length ? { kind: "recent", items } : empty;
    };
  }

  let saved: ReturnType<typeof buildSuggestions> | undefined;
  const historySearch = () => {
    // Restore ISO, aliases and medium on saved items without building the
    // search index for thousands of unrelated models.
    const wanted = new Set(recent.map((name) => name.toLowerCase()));
    const subset = catalog.filter((item) => wanted.has(item.name.toLowerCase()));
    return buildSuggestions(subset, recent, field);
  };

  return (query: string, full = false): Result => {
    const searchable = catalog.length > 0 && enoughInput(field, query);
    if (!full && recent.length) {
      const items = (saved ??= historySearch())(query);
      if (items.length) return { kind: "recent", items, canSearchAll: searchable };
    }
    if (!searchable) return empty;

    let lookup = catalogs.get(catalog);
    if (!lookup) {
      lookup = buildSuggestions(catalog, [], field);
      catalogs.set(catalog, lookup);
    }
    const items = lookup(query);
    if (!items.length) return empty;
    const prefix = query.trim().toLowerCase();
    if (!full && items.length > 100 && prefix.length >= 3 && prefix.length < 5 &&
        !items.some((item) => item.name.toLowerCase().startsWith(prefix + " "))) {
      return { kind: "narrow", items: [] };
    }
    return { kind: "catalog", items };
  };
}
