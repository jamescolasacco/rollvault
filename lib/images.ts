import sharp from "sharp";
import { mkdir, unlink } from "fs/promises";
import { basename, dirname, join, normalize, sep } from "path";
import { randomUUID } from "crypto";

/**
 * Image pipeline.
 *
 * The previous pipeline produced exactly one file per photo at 2400px, which
 * meant an 80x80 cover thumbnail downloaded the full-size image. A public
 * profile with twenty rolls pulled twenty 2400px files to paint twenty
 * thumbnails.
 *
 * Each upload now yields three derivatives plus an inline placeholder, and
 * records intrinsic dimensions so nothing on the site reflows while loading.
 */

export const UPLOAD_DIR = join(process.cwd(), "public", "uploads");

const FULL_EDGE = 2400;
const DISPLAY_EDGE = 1400;
const THUMB_EDGE = 400;
/** LQIP long edge. Small enough that the base64 stays well under 1KB. */
const LQIP_EDGE = 16;

export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES_PER_UPLOAD = 50;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/tiff",
  "image/avif",
]);

export interface ProcessedImage {
  url: string;
  displayUrl: string;
  thumbUrl: string;
  width: number;
  height: number;
  blurDataUrl: string;
}

/** Derivative file names all share a base, so deletion can find siblings. */
export function derivativePaths(base: string) {
  return {
    full: `${base}.webp`,
    display: `${base}_d.webp`,
    thumb: `${base}_t.webp`,
  };
}

/**
 * Process one image into its derivatives.
 *
 * `.rotate()` with no argument applies the EXIF orientation tag and then
 * strips it. This matters: WebP does not carry orientation the way JPEG
 * does, so without this step a portrait photo shot on a phone was written
 * out sideways and stayed that way.
 */
export async function processImage(
  buffer: Buffer,
  options: { dir?: string; baseName?: string } = {}
): Promise<ProcessedImage> {
  const dir = options.dir ?? UPLOAD_DIR;
  const base = options.baseName ?? randomUUID();
  await mkdir(dir, { recursive: true });

  const names = derivativePaths(base);
  const upright = sharp(buffer, { failOn: "none" }).rotate();

  const fullInfo = await upright
    .clone()
    .resize({ width: FULL_EDGE, height: FULL_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toFile(join(dir, names.full));

  await upright
    .clone()
    .resize({ width: DISPLAY_EDGE, height: DISPLAY_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80, effort: 4 })
    .toFile(join(dir, names.display));

  await upright
    .clone()
    .resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 74, effort: 4 })
    .toFile(join(dir, names.thumb));

  const lqipBuffer = await upright
    .clone()
    .resize({ width: LQIP_EDGE, height: LQIP_EDGE, fit: "inside" })
    .webp({ quality: 30 })
    .toBuffer();

  return {
    url: `/uploads/${names.full}`,
    displayUrl: `/uploads/${names.display}`,
    thumbUrl: `/uploads/${names.thumb}`,
    width: fullInfo.width,
    height: fullInfo.height,
    blurDataUrl: `data:image/webp;base64,${lqipBuffer.toString("base64")}`,
  };
}

/**
 * Remove a photo's files from disk, including derivatives.
 *
 * Previously nothing was unlinked at all: PhotoGrid deleted the row through
 * one endpoint and the editor then called a second endpoint that would have
 * unlinked the file, except the row was already gone so it 404'd. Every
 * deleted frame left its file behind forever.
 */
export async function deleteImageFiles(url: string | null | undefined) {
  if (!url || !url.startsWith("/uploads/")) return;

  const relative = url.slice("/uploads/".length);
  if (!relative || relative.includes("..")) return;

  // Legacy custom covers live at /uploads/covers/<file>, so a nested path has
  // to be tolerated. Resolve it and confirm containment rather than trusting
  // the shape of the string.
  const dir = join(UPLOAD_DIR, dirname(relative));
  const resolvedDir = normalize(dir);
  if (resolvedDir !== UPLOAD_DIR && !resolvedDir.startsWith(UPLOAD_DIR + sep)) {
    return;
  }

  const fileName = basename(relative);
  const base = fileName.replace(/(_d|_t)?\.[^.]+$/, "");
  const names = derivativePaths(base);

  await Promise.all(
    // The original filename is included because legacy rows predate the
    // derivative naming scheme and may use a different extension.
    [...new Set([fileName, names.full, names.display, names.thumb])].map(
      async (name) => {
        try {
          await unlink(join(resolvedDir, name));
        } catch {
          // Already gone, or never existed for legacy rows. Not an error.
        }
      }
    )
  );
}

/** Validate an incoming file before any disk work happens. */
export function validateUploadFile(file: File): string | null {
  if (!file || !file.type || !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return "Unsupported file type.";
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File must be ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB or less.`;
  }
  return null;
}

/**
 * Pick the best available source for a given role, degrading gracefully for
 * legacy rows uploaded before derivatives existed.
 */
export function imageSrc(
  photo: { url: string; displayUrl?: string | null; thumbUrl?: string | null },
  role: "thumb" | "display" | "full"
) {
  if (role === "thumb") return photo.thumbUrl || photo.displayUrl || photo.url;
  if (role === "display") return photo.displayUrl || photo.url;
  return photo.url;
}
