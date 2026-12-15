import { createHash, randomUUID } from "node:crypto";
import { constants, copyFile, link, mkdir, readdir, readFile, rename, rm, rmdir, stat, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { processPhoto, UPLOAD_DIR, type ProcessedPhoto } from "./images";
import { originalPath, prepareOriginals } from "./originals";
import type { CapturePatch } from "./photoCapture";
import { MAX_STAGED_PHOTOS } from "./uploadLimits";
import { UPLOAD_ID } from "./uploadPolicy";

const ROOT = join(process.cwd(), ".staged-uploads");
const LIFETIME = 60 * 60 * 1000;

export class StageFullError extends Error {}

function key(id: string) {
  if (!UPLOAD_ID.test(id)) throw new Error("Invalid upload key.");
  return id.toLowerCase();
}

function ownerDir(userId: string) {
  if (!userId) throw new Error("Missing upload owner.");
  return join(ROOT, createHash("sha256").update(userId).digest("hex"));
}

function missing(error: unknown) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  return undefined;
}

const remove = (dir: string) => rm(dir, { recursive: true, force: true });
const entries = async (dir: string) => await readdir(dir, { withFileTypes: true }).catch(missing) ?? [];

// Reserve one directory per photo before decoding so all server workers
// count in-flight uploads. Only the final, atomic metadata rename makes the
// derivatives and private JPG available for a claim.
export async function stageImage(
  userId: string, batchId: string, uploadId: string, buffer: Buffer,
  signal: AbortSignal, maxPending = MAX_STAGED_PHOTOS,
): Promise<string | null> {
  const owner = ownerDir(userId);
  const batch = key(batchId);
  const dir = join(owner, batch + "." + key(uploadId));
  signal.throwIfAborted();
  await mkdir(owner, { recursive: true, mode: 0o700 });
  try {
    await mkdir(dir, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      const ready = await readFile(join(dir, "ready.json"), "utf8").catch(missing);
      if (ready) return JSON.parse(ready).capture.dateTaken ?? null;
    }
    throw error;
  }

  try {
    const pending = await entries(owner);
    if (pending.some(entry => entry.name === batch)) throw new Error("Upload cancelled.");
    if (pending.some(entry => entry.name === ".overflow") ||
        pending.filter(entry => entry.isDirectory()).length > Math.min(MAX_STAGED_PHOTOS, maxPending)) {
      throw new StageFullError("Too many pending photos.");
    }
    const { importCapture } = await import("./importCapture");
    const capture: CapturePatch = await importCapture(buffer).catch(() => ({}));
    signal.throwIfAborted();
    const image = await processPhoto(buffer, { stagingDir: dir });
    await writeFile(join(dir, "metadata"), JSON.stringify({ image, capture }));
    signal.throwIfAborted();
    await rename(join(dir, "metadata"), join(dir, "ready.json"));
    return capture.dateTaken ?? null;
  } catch (error) {
    await remove(dir);
    throw error;
  }
}

// A claim takes exclusive ownership by moving the entire ready directory.
// Keep it outside public until the caller has authorized the destination.
export async function claimStagedImage(
  userId: string, batchId: string, uploadId: string, isDigital: boolean,
  keepOriginal = true,
): Promise<(ProcessedPhoto & CapturePatch) | null> {
  const owner = ownerDir(userId);
  const batch = key(batchId);
  const dir = join(owner, batch + "." + key(uploadId));
  const ready = await stat(join(dir, "ready.json")).catch(missing);
  if (!ready) return null;
  const claim = join(owner, randomUUID() + ".claim");
  const published: string[] = [];
  try {
    await rename(dir, claim);
    if (Date.now() - ready.mtimeMs >= LIFETIME || await stat(join(owner, batch)).catch(missing)) return null;
    const { image, capture }: { image: ProcessedPhoto; capture: CapturePatch } =
      JSON.parse(await readFile(join(claim, "ready.json"), "utf8"));
    await mkdir(UPLOAD_DIR, { recursive: true });
    const destinations = [image.url, image.displayUrl, image.thumbUrl].map(url => join(UPLOAD_DIR, basename(url)));
    if (keepOriginal) {
      // Incomplete batches retry from the browser's file.
      if (!image.originalKey) return null;
      await prepareOriginals();
      destinations.push(originalPath(image.originalKey));
    } else {
      // Leave the staged JPG in the claim so cleanup discards it.
      image.originalKey = null;
    }
    for (const destination of destinations) {
      const source = join(claim, basename(destination));
      try {
        await link(source, destination);
      } catch (error) {
        // Some installations keep public/uploads on a separate volume.
        if ((error as NodeJS.ErrnoException).code !== "EXDEV") throw error;
        await copyFile(source, destination, constants.COPYFILE_EXCL);
      }
      published.push(destination);
    }
    return isDigital ? { ...image, ...capture } : image;
  } catch (error) {
    await Promise.all(published.map(file => rm(file, { force: true })));
    missing(error);
    return null;
  } finally {
    await remove(claim).catch(() => console.error("Could not clean up claimed upload."));
  }
}

export async function discardStagedBatch(userId: string, batchId: string) {
  const owner = ownerDir(userId);
  const batch = key(batchId);
  await mkdir(owner, { recursive: true, mode: 0o700 });
  // A cancelled request can reach the server after DELETE. Leave a short-
  // lived marker so that late arrivals cannot recreate the discarded batch.
  const marker = join(owner, batch);
  await writeFile(marker, "");
  const pending = await entries(owner);
  // Bound cancellation records too. After excessive clears, pause staging
  // until expiry rather than accepting late files for an untracked batch.
  if (pending.filter(entry => entry.isFile()).length > MAX_STAGED_PHOTOS) {
    await rename(marker, join(owner, ".overflow")).catch(missing);
  }
  for (const entry of pending) {
    if (entry.name.startsWith(batch + ".")) await remove(join(owner, entry.name));
  }
}

export async function sweepStagedImages(now = Date.now()) {
  for (const account of await entries(ROOT)) {
    if (!account.isDirectory()) continue;
    const owner = join(ROOT, account.name);
    const pending = await entries(owner);
    if (!pending.length) {
      // Remove only empty folders. A concurrent selection may have just arrived.
      const info = await stat(owner).catch(missing);
      if (info && now - info.mtimeMs >= LIFETIME) {
        await rmdir(owner).catch(error => {
          if (error.code !== "ENOTEMPTY") missing(error);
        });
      }
    }
    for (const entry of pending) {
      const file = join(owner, entry.name);
      const info = await stat(file).catch(missing);
      if (info && now - info.mtimeMs >= LIFETIME) await remove(file);
    }
  }
}
