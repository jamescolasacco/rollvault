import sharp from "sharp";
import type { CapturePatch } from "./photoCapture";

// Sharp exposes the TIFF block directly for PNG and with an Exif header for
// JPEG/WebP. Standalone TIFF files are already laid out like that block.
function fromTiff(bytes: Buffer): CapturePatch {
  if (bytes.toString("latin1", 0, 6) === "Exif\0\0") bytes = bytes.subarray(6);
  const order = bytes.toString("latin1", 0, 2);
  if (bytes.length < 8 || (order !== "II" && order !== "MM")) return {};
  const little = order === "II";
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const short = (i: number) => view.getUint16(i, little);
  const long = (i: number) => view.getUint32(i, little);
  if (short(2) !== 42) return {};

  // Only index the main directory and its Exif subdirectory, never GPS,
  // thumbnails, maker notes, or further links supplied by the file.
  const entries = new Map<number, number>();
  function directory(offset: number) {
    if (offset < 8 || offset + 2 > bytes.length) return;
    const count = short(offset);
    if (count > 1024 || offset + 2 + count * 12 > bytes.length) return;
    for (let index = 0; index < count; index++) {
      const entry = offset + 2 + index * 12;
      entries.set(short(entry), entry);
    }
  }
  directory(long(4));
  const exif = entries.get(0x8769);
  if (exif && short(exif + 2) === 4 && long(exif + 4) === 1) directory(long(exif + 8));

  function text(tag: number) {
    const entry = entries.get(tag);
    if (!entry || short(entry + 2) !== 2) return;
    const length = long(entry + 4);
    if (!length || length > 256) return;
    const start = length <= 4 ? entry + 8 : long(entry + 8);
    if (start < 8 || start + length > bytes.length) return;
    const value = bytes.toString("utf8", start, start + length).split("\0", 1)[0].trim().replace(/\s+/g, " ");
    if (/[\p{Cc}\p{Cf}\uFFFD]/u.test(value) || /^(unknown|n\/a|none|[-?]*)$/i.test(value)) return;
    return value;
  }
  function integer(tag: number) {
    const entry = entries.get(tag);
    if (!entry || long(entry + 4) !== 1) return;
    const format = short(entry + 2);
    if (format === 3) return short(entry + 8);
    if (format === 4) return long(entry + 8);
  }
  function rational(tag: number) {
    const entry = entries.get(tag);
    if (!entry || long(entry + 4) !== 1) return;
    const format = short(entry + 2);
    if (format !== 5 && format !== 10) return;
    const start = long(entry + 8);
    if (start < 8 || start + 8 > bytes.length) return;
    const read = format === 5 ? long : (i: number) => view.getInt32(i, little);
    const denominator = read(start + 4);
    if (denominator > 0) return read(start) / denominator;
  }

  const capture: CapturePatch = {};
  const camera = equipment(text(0x010f), text(0x0110));
  const lens = equipment(text(0xa433), text(0xa434));
  if (camera) capture.camera = camera;
  if (lens) capture.lens = lens;

  // Keep the original camera-local calendar day, even across time zones.
  const original = text(0x9003)?.match(/^(\d{4}):(\d{2}):(\d{2})(?: |$)/);
  if (original && original[1] !== "0000") {
    const day = original.slice(1).join("-");
    const date = new Date(day);
    if (Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day) capture.dateTaken = day;
  }

  // A saturated 16-bit sensitivity can point to a higher 32-bit value.
  const iso = [0x8827, 0x8833, 0x8832, 0x8831].map(integer)
    .find((value) => value && value !== 65535 && value <= 2_147_483_647);
  if (iso) capture.iso = iso;
  const focal = rational(0x920a);
  if (focal && focal >= 0.005 && focal <= 100000) capture.focalLength = String(Number(focal.toFixed(2)));

  // Prefer direct FNumber and ExposureTime. Some exports only have the
  // logarithmic APEX aperture and shutter speed tags.
  const av = rational(0x9202);
  const tv = rational(0x9201);
  const f = rational(0x829d) || (av !== undefined ? 2 ** (av / 2) : undefined);
  const seconds = rational(0x829a) || (tv !== undefined ? 2 ** -tv : undefined);
  if (f && f >= 0.005 && f <= 100000) capture.aperture = String(Number(f.toFixed(2)));
  if (seconds && seconds >= 1e-7 && seconds <= 86400) {
    const reciprocal = Math.round(1 / seconds);
    capture.shutterSpeed = reciprocal > 1 && Math.abs(seconds * reciprocal - 1) < 0.005
      ? "1/" + reciprocal
      : String(Number(seconds.toFixed(8)));
  }
  return capture;
}

function equipment(make?: string, model?: string) {
  if (!model) return;
  const brand = make?.replace(/\s+(?:imaging company|imaging corp|corporation|camera ag)\b.*/i, "");
  const label = !brand || model.toLowerCase().startsWith(brand.toLowerCase()) ? model : brand + " " + model;
  if (label.length <= 120) return label;
}

/** Read only the allowed capture fields before the upload is re-encoded. */
export async function readPhotoCapture(buffer: Buffer): Promise<CapturePatch> {
  try {
    const { format, exif } = await sharp(buffer).metadata();
    const tags = format === "tiff" ? buffer : exif;
    return tags ? fromTiff(tags) : {};
  } catch {
    // Bad EXIF should never block an otherwise readable photo.
    return {};
  }
}
