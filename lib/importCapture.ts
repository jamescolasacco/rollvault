import cameras from "./digitalCameras.json";
import lenses from "./filmLenses.json";
import { readPhotoCapture } from "./exif";
import { parseCapturePatch, type CapturePatch } from "./photoCapture";

// EXIF model names usually have different punctuation and spacing from the
// catalog. Resolve only unambiguous, complete names. A partial match could
// turn a real camera or adapted lens into a different model.
function key(name: string) {
  return name.toLowerCase().normalize("NFKD").replace(/\+/g, "plus").replace(/[^\p{L}\p{N}]/gu, "");
}

function index<T extends [string, ...unknown[]]>(rows: T[], start: number) {
  const map = new Map<string, T | null>();
  for (const row of rows) {
    for (const name of row.slice(start) as string[]) {
      const id = key(name);
      if (id) map.set(id, map.has(id) && map.get(id) !== row ? null : row);
    }
  }
  for (const row of rows) map.set(key(row[0]), row);
  return map;
}

type Camera = [string, number, string, ...string[]];
type Lens = [string, number, ...string[]];
let cameraIndex: Map<string, Camera | null> | undefined;
let lensIndex: Map<string, Lens | null> | undefined;

export async function importCapture(buffer: Buffer) {
  const data: CapturePatch = {};
  const tags = await readPhotoCapture(buffer);
  // Ignore individual malformed tags without losing other fields or the photo.
  for (const [field, value] of Object.entries(tags)) {
    const parsed = parseCapturePatch({ [field]: value });
    if ("data" in parsed) Object.assign(data, parsed.data);
  }
  if (data.camera) {
    cameraIndex ??= index(cameras.cameras as Camera[], 3);
    const camera = cameraIndex.get(key(data.camera));
    if (camera) {
      data.camera = camera[0];
      if (camera[2]) data.sensorFormat = camera[2];
    }
  }
  if (data.lens) {
    lensIndex ??= index(lenses.lenses as Lens[], 2);
    const lens = lensIndex.get(key(data.lens)) ??
      (/^(?:RF|EF)(?:-S)?\s*\d/i.test(data.lens) ? lensIndex.get(key("Canon " + data.lens)) : undefined);
    if (lens) data.lens = lens[0];
  }
  return data;
}
