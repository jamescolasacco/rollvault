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
    .replace(/([a-z])\.(?=\d)/g, "$1") // CP.3 and CP3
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

// Prefer the camera's native system for ambiguous searches. Never filter by
// mount here, since adapted and third-party lenses are common.
function preferredSystem(camera: string) {
  if (/^Canon (?:EOS )?R/i.test(camera)) return "canonrf";
  if (/^Canon EOS M/i.test(camera)) return "canonefm";
  if (/^Nikon Z/i.test(camera)) return "nikonnikkorz";
  if (/^Fuji(?:film)? X-(?:T|H|E|M|A|S|Pro)/i.test(camera)) return "fujifilmfujinonxf";
  if (/^Fuji(?:film)? GFX/i.test(camera)) return "fujifilmfujinongf";
  if (/^Sony (?:a|α|Alpha )?(?:[179]\b|7[SRCO])/i.test(camera)) return "sonyfe";
  if (/^Sony (?:a[3-6]\d{3}|NEX-|ZV-E10)/i.test(camera)) return "sonye";
}

export function buildLensSearch(history: string[], camera?: string | null) {
  const system = preferredSystem(camera ?? "");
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
    const preferred = parts.includes("nikon") && parts.includes("z") ? "nikonnikkorz" : system;
    const native = (lens: Lens) => preferred && lens.compact.startsWith(preferred);
    const focalAndStop = parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+\.\d+$/.test(parts[1]);
    if (hits.length > 24 && length < 5 && !brands.has(compact) && !(focalAndStop && hits.some(native))) {
      return { kind: "narrow", names: [] };
    }

    // Keep partial matches while typing, but an exact stop like f/2 should
    // outrank f/2.8 even if the latter has a shorter model name.
    const stop = focalAndStop ? "f" + parts[1] : parts.find((part) => /^[ft]\d+(?:\.\d+)?$/.test(part));
    const score = (lens: Lens) => {
      if (lens.compact === compact) return 20;
      if (lens.aliases.includes(compact)) return 19;
      // Read the stop from the display name before punctuation is removed.
      // Otherwise "f/2.8 (35 Flex)" looks like "f2.835" in the compact index.
      const aperture = stop && lens.name.match(/\dmm ([fT])\/?(\d+(?:\.\d+)?)/i);
      const exactStop = aperture && aperture[1].toLowerCase() === stop[0]
        && Number(aperture[2]) === Number(stop.slice(1));
      const bonus = (exactStop ? 8 : 0) + (native(lens) ? 4 : 0);
      // For "FD 50", prefer a 50mm prime over a 500mm or 28–50mm zoom.
      if (lens.prefixes.some((p) => p.startsWith(compact + "mm"))) return bonus + 3;
      if (lens.prefixes.some((p) => p.startsWith(compact))) return bonus + 2;
      if (lens.prefixes.some((p) => parts.some((part) => p.startsWith(part + "mm")))) return bonus + 1;
      return bonus;
    };
    const ranked = hits.map((lens) => ({ name: lens.name, score: score(lens) }));
    ranked.sort((a, b) => b.score - a.score);
    return { kind: "catalog", names: ranked.map((hit) => hit.name) };
  };
}
