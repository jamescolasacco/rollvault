import sharp from "sharp";
import { removeOriginal, saveOriginal } from "./originals";
import { mkdir, realpath, unlink } from "fs/promises";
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
  dir = UPLOAD_DIR
): Promise<ProcessedImage> {
  const base = randomUUID();
  // A private staging directory is reserved by its caller. Never recreate
  // it if the selection was cancelled during processing.
  if (dir === UPLOAD_DIR) await mkdir(dir, { recursive: true });

  const names = derivativePaths(base);
  try {
    return await renderDerivatives(buffer, names, dir);
  } catch (error) {
    // A failed later resize or disk write must not leave partial images behind.
    await Promise.allSettled(Object.values(names).map(name => unlink(join(dir, name))));
    throw error;
  }
}

// Covers and avatars never need a downloadable file. For frames, store the
// original separately and keep only the display copies in public/uploads.
export type ProcessedPhoto = ProcessedImage & { originalKey: string | null };

export async function processPhoto(
  buffer: Buffer,
  { stagingDir, keepOriginal = true }: { stagingDir?: string; keepOriginal?: boolean } = {},
): Promise<ProcessedPhoto> {
  const image = await processImage(buffer, stagingDir);
  if (!keepOriginal) return { ...image, originalKey: null };
  try {
    return { ...image, originalKey: await saveOriginal(buffer, stagingDir) };
  } catch (error) {
    // The staging caller discards its entire directory on error.
    if (!stagingDir) await deleteImageFiles(image.url);
    throw error;
  }
}

export async function discardPhoto(photo: ProcessedPhoto) {
  await Promise.all([deleteImageFiles(photo.url), removeOriginal(photo.originalKey)]);
}

async function renderDerivatives(
  buffer: Buffer,
  names: ReturnType<typeof derivativePaths>,
  dir: string
): Promise<ProcessedImage> {
  // Reject incomplete scans instead of silently storing damaged frames.
  const upright = sharp(buffer, { failOn: "truncated" }).rotate();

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
  let resolvedDir = normalize(join(UPLOAD_DIR, dirname(relative)));
  if (resolvedDir !== UPLOAD_DIR) {
    if (!resolvedDir.startsWith(UPLOAD_DIR + sep)) return;
    try {
      const [root, nested] = await Promise.all([realpath(UPLOAD_DIR), realpath(resolvedDir)]);
      if (!nested.startsWith(root + sep)) return;
      resolvedDir = nested;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error("Image cleanup failed", error);
      }
      return;
    }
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
        } catch (error) {
          // Some legacy rows have no derivatives. Report other storage errors
          // without failing a request whose database changes already committed.
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
            console.error("Image cleanup failed", error);
          }
        }
      }
    )
  );
}

// Re-exported so server code has one import site for both.
export { validateUploadFile, ALLOWED_IMAGE_MIME_TYPES, MAX_FILE_SIZE_BYTES } from "./uploadLimits";
export { imageSrc, type ImageSource } from "./imageUrl";
