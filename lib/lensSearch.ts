import catalog from "./filmLenses.json";

type Lens = { name: string; compact: string; prefixes: string[]; aliases: string[] };
type Result = { kind: "recent" | "catalog" | "narrow" | "empty"; names: string[] };
const empty: Result = { kind: "empty", names: [] };

// Keep model codes (44-2), apertures (1.4) and accented names searchable.
// Splitting only at spaces in the query keeps "C35" distinct from "C 35".
function words(text: string) {
  return text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    // Accept alternate spellings, spacing and a focal length attached to the brand.
    .replace(/\bseven(?=[\s-]*art)/g, "7")
    .replace(/\b(7|tt)[\s-]+(?=art)/g, "$1")
    .replace(/\b7artisans?/g, "7artisans ")
    .replace(/\bttartisans?/g, "ttartisan ")
    .replace(/\bsuper\s*35\b/g, "s35")
    .replace(/ƒ/g, "f").replace(/(\d),(?=\d)/g, "$1.")
    .replace(/\b1\s*:\s*(?=\d)/g, "f")
    .replace(/(\d)\s+mm\b/g, "$1mm")
    .replace(/(\d)(?=[ft](?:\/?\d|\b))/g, "$1 ")
    .replace(/(\d)[/+](?=\d)/g, "$1 ")
    .replace(/\.(?!\d)|[^\p{L}\p{N}.\s]/gu, "")
    .split(/\s+/).filter(Boolean);
}

function index(name: string, aliases: string[] = []): Lens {
  if (/\dmm T\d/i.test(name)) aliases = [...aliases, "cinema"];
  const labels = [name, ...aliases].map((label) => words(label).join(""));
  const prefixes = [name, ...aliases].flatMap((label) => {
    // Start at word and number boundaries, including the 50 in FD50 and 1.8 in f/1.8.
    const parts = words(label.replace(/[-–]/g, " ")).flatMap((word) =>
      // A Super 35 format designation isn't a 35mm focal length.
      word.match(/s35\b|[\p{L}]+|\d+(?:\.\d+)?/gu) ?? []);
    return parts.map((_, i) => parts.slice(i).join(""));
  });
  return { name, compact: labels[0], aliases: labels.slice(1), prefixes: [...new Set(prefixes)] };
}

const rows = catalog.lenses as [string, number, ...string[]][];
const aliases = new Map(rows.filter((r) => r.length > 2).map(([name, , ...extra]) => [name, extra]));

// Most searches include at least one three-character term. Start with its
// smallest candidate set instead of scanning every model on each keystroke.
function buildIndex() {
  const byPrefix = new Map<string, Lens[]>();
  const brands = new Set<string>();
  const models = rows.map(([name, , ...extra]) => {
    const lens = index(name, extra);
    brands.add(words(name)[0]);
    for (const key of new Set(lens.prefixes.map((prefix) => prefix.slice(0, 3)))) {
      const group = byPrefix.get(key);
      if (group) group.push(lens);
      else byPrefix.set(key, [lens]);
    }
    return lens;
  });
  return { byPrefix, brands, models };
}

let catalogIndex: ReturnType<typeof buildIndex> | undefined;

export function buildLensSearch(history: string[]) {
  // Keep private entries separate and preserve exactly what the photographer typed.
  const recent = history.map((name) => index(name, aliases.get(name)));

  return (query: string): Result => {
    if (!query.trim()) return history.length ? { kind: "recent", names: history } : empty;
    const parts = words(query);
    const compact = parts.join("");
    if (!compact) return empty;
    const matches = (lens: Lens) => parts.every((part) =>
      lens.prefixes.some((prefix) => prefix.startsWith(part)));
    const saved = recent.filter(matches);
    if (saved.length) return { kind: "recent", names: saved.map((lens) => lens.name) };

    const length = compact.replaceAll(".", "").length;
    if (length < 3) return empty;
    const { models, byPrefix, brands } = catalogIndex ??= buildIndex();
    let candidates = models;
    for (const part of parts) {
      if (part.length < 3) continue;
      const group = byPrefix.get(part.slice(0, 3));
      if (!group) return empty;
      if (group.length < candidates.length) candidates = group;
    }
    const hits = candidates.filter(matches);
    if (!hits.length) return empty;
    // A complete brand should never disappear as its catalog grows. The UI
    // only shows three matches at once, even for makers with hundreds of lenses.
    if (hits.length > 24 && length < 5 && !brands.has(compact)) return { kind: "narrow", names: [] };

    // For "FD 50", prefer a 50mm prime over a 500mm or 28–50mm zoom.
    const score = (lens: Lens) => {
      if (lens.compact === compact) return 5;
      if (lens.aliases.includes(compact)) return 4;
      if (lens.prefixes.some((p) => p.startsWith(compact + "mm"))) return 3;
      if (lens.prefixes.some((p) => p.startsWith(compact))) return 2;
      return lens.prefixes.some((p) => parts.some((part) => p.startsWith(part + "mm"))) ? 1 : 0;
    };
    const ranked = hits.map((lens) => ({ name: lens.name, score: score(lens) }));
    ranked.sort((a, b) => b.score - a.score);
    return { kind: "catalog", names: ranked.map((hit) => hit.name) };
  };
}
