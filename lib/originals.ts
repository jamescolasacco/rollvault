import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { UPLOAD_ID } from "./uploadPolicy";

// Kept outside public/ so neither Next's file server nor the uploads route
// can bypass the roll's download setting. Never use a client filename here.
export const ORIGINALS_DIR = join(process.cwd(), ".originals");

export function originalPath(key: string, dir = ORIGINALS_DIR) {
  if (!UPLOAD_ID.test(key)) throw new Error("Invalid original key.");
  return join(dir, key + ".jpg");
}

export async function prepareOriginals() {
  await mkdir(ORIGINALS_DIR, { recursive: true, mode: 0o700 });
}

// The caller has decoded the image already. Use its actual file format,
// independent of the uploaded extension and browser-supplied MIME type.
export async function saveOriginal(buffer: Buffer, dir = ORIGINALS_DIR) {
  const image = sharp(buffer, { failOn: "truncated" });
  const { format } = await image.metadata();
  const jpg = format === "jpeg" ? buffer : await image.rotate().flatten({ background: "#fff" })
    .jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toBuffer();
  if (dir === ORIGINALS_DIR) await prepareOriginals();
  const key = randomUUID();
  const path = originalPath(key, dir);
  try {
    await writeFile(path, jpg, { mode: 0o600, flag: "wx" });
    return key;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") await unlink(path).catch(() => {});
    throw error;
  }
}

export async function removeOriginal(key?: string | null) {
  if (!key || !UPLOAD_ID.test(key)) return;
  try {
    await unlink(originalPath(key));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("Original cleanup failed", error);
  }
}

export function editorPhoto<T extends { originalKey: string | null }>({ originalKey, ...photo }: T) {
  return { ...photo, hasOriginal: Boolean(originalKey) };
}
