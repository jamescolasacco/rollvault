/**
 * Backfill derivatives and dimensions for photos uploaded before the image
 * pipeline generated them.
 *
 * Deliberately does NOT re-encode the existing full-size file. Those are
 * already WebP; running them through the encoder again would cost quality
 * for no benefit. Only the missing display/thumb derivatives, intrinsic
 * dimensions and LQIP are produced.
 *
 * Safe to re-run: photos that already have all four are skipped.
 *
 *   npx tsx scripts/backfill-images.ts [--force]
 */

import { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { readFile, access } from "fs/promises";
import { join, basename } from "path";

const prisma = new PrismaClient();

const UPLOAD_DIR = join(process.cwd(), "public", "uploads");
const DISPLAY_EDGE = 1400;
const THUMB_EDGE = 400;
const LQIP_EDGE = 16;

async function exists(path: string) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const force = process.argv.includes("--force");

  const photos = await prisma.photo.findMany({
    where: force
      ? {}
      : {
          OR: [
            { width: null },
            { height: null },
            { blurDataUrl: null },
            { thumbUrl: null },
            { displayUrl: null },
          ],
        },
    select: { id: true, url: true },
  });

  if (photos.length === 0) {
    console.log("Nothing to backfill — every photo already has derivatives.");
    return;
  }

  console.log(`Backfilling ${photos.length} photo(s)...\n`);

  let done = 0;
  let skipped = 0;
  let failed = 0;

  for (const photo of photos) {
    if (!photo.url.startsWith("/uploads/")) {
      skipped += 1;
      continue;
    }

    const fileName = basename(photo.url);
    const sourcePath = join(UPLOAD_DIR, fileName);

    if (!(await exists(sourcePath))) {
      console.warn(`  missing file, skipping: ${fileName}`);
      skipped += 1;
      continue;
    }

    try {
      const buffer = await readFile(sourcePath);
      // Already-stored files were written post-rotation, but .rotate() is a
      // no-op on an image with no orientation tag, so it is safe either way.
      const source = sharp(buffer, { failOn: "none" }).rotate();
      const metadata = await source.metadata();

      const base = fileName.replace(/\.[^.]+$/, "");
      const displayName = `${base}_d.webp`;
      const thumbName = `${base}_t.webp`;

      await source
        .clone()
        .resize({ width: DISPLAY_EDGE, height: DISPLAY_EDGE, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toFile(join(UPLOAD_DIR, displayName));

      await source
        .clone()
        .resize({ width: THUMB_EDGE, height: THUMB_EDGE, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 74, effort: 4 })
        .toFile(join(UPLOAD_DIR, thumbName));

      const lqip = await source
        .clone()
        .resize({ width: LQIP_EDGE, height: LQIP_EDGE, fit: "inside" })
        .webp({ quality: 30 })
        .toBuffer();

      await prisma.photo.update({
        where: { id: photo.id },
        data: {
          displayUrl: `/uploads/${displayName}`,
          thumbUrl: `/uploads/${thumbName}`,
          width: metadata.width ?? null,
          height: metadata.height ?? null,
          blurDataUrl: `data:image/webp;base64,${lqip.toString("base64")}`,
        },
      });

      done += 1;
      if (done % 25 === 0) console.log(`  ${done}/${photos.length}...`);
    } catch (error) {
      failed += 1;
      console.error(`  failed: ${fileName}`, error);
    }
  }

  console.log(
    `\nDone. ${done} backfilled, ${skipped} skipped, ${failed} failed.`
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
