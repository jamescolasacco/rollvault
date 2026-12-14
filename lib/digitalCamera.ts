import archive from "./digitalCameras.json";
import type { CapturePatch } from "./photoCapture";

type Camera = { name: string; sensorFormat?: string; aliases: string[] };
const rows = archive.cameras as [string, number, string, ...string[]][];

// Generate complete model names from the catalog, never a fuzzy match
// against a fragment of an uploaded or manually entered camera name.
const families: Record<string, RegExp> = {
  Canon: /^(?:EOS|PowerShot)[ -]+/i, Casio: /^Exilim /i, Fujifilm: /^FinePix /i,
  Kodak: /^(?:EasyShare|PixPro) /i, Minolta: /^DiMAGE /i, Nikon: /^Coolpix /i,
  Olympus: /^(?:OM-D|PEN|Tough) /i, Panasonic: /^Lumix /i, Pentax: /^Optio /i,
  Ricoh: /^Caplio /i, Samsung: /^Digimax /i, Sony: /^Cyber-shot /i,
};
const generations = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

function makeOf(name: string) {
  return name.match(/^(?:OM System|Phase One|Konica Minolta|\S+)/)?.[0] ?? "";
}
const makes = new Set(rows.map(([name]) => makeOf(name)));

function modelNames(name: string, aliases: string[]) {
  const make = makeOf(name);
  const names = new Set([name, ...aliases]);
  for (const label of [name, ...aliases]) {
    const branded = label.startsWith(make + " ");
    if (!branded && makes.has(makeOf(label))) continue;
    const model = branded ? label.slice(make.length + 1) : label;
    const family = families[make];
    for (const code of family ? [model, model.replace(family, "")] : [model]) {
      if (!/\d/.test(code)) continue;
      names.add(make + " " + code);
      if (/[a-z]/i.test(code)) names.add(code);
    }
  }

  // Expand known generations from the catalog side only. An M in a real
  // model code is not by itself evidence that it means "Mark".
  for (const label of [...names]) {
    const match = label.match(/^(.*?)(?: (Mark|Mk))? (II|III|IV|V|VI|VII|VIII)( .*)?$/i);
    if (!match || (!match[2] && match[3] === "V")) continue;
    const [, base, , roman, tail = ""] = match;
    const n = generations.indexOf(roman.toUpperCase());
    for (const version of [roman, "Mark " + roman, "Mk " + roman, "Mark " + n, "Mk" + n, "M" + n]) {
      names.add(base + " " + version + tail);
    }
  }
  names.delete(name);
  return [...names];
}

export const digitalModels: Camera[] = rows.map(([name, , sensor, ...aliases]) => ({
  name, sensorFormat: sensor || undefined, aliases: modelNames(name, aliases),
}));

function key(text: string) {
  return text.normalize("NFKD").toLowerCase().replace(/\+/g, "plus").replace(/[^\p{L}\p{N}]/gu, "");
}

// EXIF Make can be a company name while Model uses a different trading
// name. Only unwrap known combinations, never drop an arbitrary maker.
function cameraLabel(text: string) {
  return text.trim().replace(/\s+/g, " ")
    .replace(/^OM Digital Solutions (?:Corporation )?(?:OM System )?/i, "OM System ")
    .replace(/^Eastman Kodak Company (?:Kodak )?/i, "Kodak ")
    .replace(/^Casio Computer Co[., ]*Ltd[., ]+/i, "Casio ")
    .replace(/^Fuji Photo Film Co[., ]*Ltd[., ]+/i, "Fujifilm ")
    .replace(/^(\S+) (?:imaging company|imaging corp|corporation|camera ag|inc)\b[., ]+(?:ltd[., ]+)?/i, "$1 ")
    .replace(/^Ricoh (?=Pentax )/i, "")
    .replace(/^(\S+) \1 /i, "$1 ")
    .replace(/ (?:zoom )?digital camera$/i, "");
}

function buildIndex() {
  const index = new Map<string, Camera | null>();
  for (const camera of digitalModels) {
    for (const alias of camera.aliases) {
      const id = key(alias);
      if (id) index.set(id, index.has(id) && index.get(id) !== camera ? null : camera);
    }
  }
  // Full catalog names take precedence over aliases. A shared shorthand
  // such as R8 (Canon or Ricoh) stays ambiguous regardless of row order.
  for (const camera of digitalModels) index.set(key(camera.name), camera);
  return index;
}

let index: ReturnType<typeof buildIndex> | undefined;
export function findDigitalCamera(label?: string | null) {
  if (!label) return;
  index ??= buildIndex();
  const id = key(label);
  // Keep short letter-only aliases literal. A partial series like X-T
  // must not be treated as the complete XT model code.
  if (/^[a-z]{1,3}$/.test(id) && id !== label.trim().toLowerCase()) return;
  const match = index.get(id);
  if (match !== undefined) return match ?? undefined;
  return index.get(key(cameraLabel(label))) ?? undefined;
}

// New imports omit the sensor field. Saved photos use null for a clear.
// A noncanonical EXIF name indicates an older, unrecognized import. Resolve
// it on read without overwriting the original record or a manual format.
export function resolvePhotoCamera<T extends CapturePatch>(photo: T): T {
  if (!photo.camera) return photo;
  const camera = findDigitalCamera(photo.camera);
  if (!camera || (camera.name === photo.camera && photo.sensorFormat !== undefined)) return photo;
  const sensorFormat = photo.sensorFormat ?? camera.sensorFormat;
  return { ...photo, camera: camera.name, ...(sensorFormat && { sensorFormat }) };
}

// A camera edit can fill a shared blank or replace the old model's default.
// A mixed selection or a photographer's custom format stays untouched.
export function sensorForCameraEdit(photos: CapturePatch[], camera?: string | null) {
  const next = findDigitalCamera(camera);
  if (!next?.sensorFormat || !photos.length) return;
  const previous = photos[0].sensorFormat ?? null;
  if (previous === next.sensorFormat || photos.some(photo =>
    (photo.sensorFormat ?? null) !== previous ||
    (previous && findDigitalCamera(photo.camera)?.sensorFormat !== previous)
  )) return;
  if (photos.every(photo => photo.camera === next.name)) return;
  return next.sensorFormat;
}
