/**
 * Remove upload files that no longer belong to any photo, roll cover or avatar.
 *
 *   npx tsx scripts/sweep-orphans.ts          # report only
 *   npx tsx scripts/sweep-orphans.ts --delete # actually remove them
 *
 * IMPORTANT: this script must know about every kind of file the pipeline
 * writes. It previously compared filenames against Photo.url alone, so once
 * uploads began producing _d and _t derivatives it classified all of them as
 * orphans and deleted them — silently undoing the backfill and leaving the
 * site serving full-size images everywhere.
 *
 * It also now defaults to a dry run. A destructive sweep should be something
 * you opt into, not the default behaviour of running the file.
 */

import { PrismaClient } from "@prisma/client";
import { readdir, unlink, stat } from "fs/promises";
import { basename, join } from "path";

const prisma = new PrismaClient();
const UPLOAD_DIR = join(process.cwd(), "public", "uploads");

/** Every derivative that a single stored URL legitimately owns. */
function derivativesOf(url: string): string[] {
  const file = basename(url);
  const base = file.replace(/(_d|_t)?\.[^.]+$/, "");
  return [file, `${base}.webp`, `${base}_d.webp`, `${base}_t.webp`];
}

async function main() {
  const shouldDelete = process.argv.includes("--delete");

  let files: string[];
  try {
    files = await readdir(UPLOAD_DIR);
  } catch {
    console.log("No uploads directory. Nothing to sweep.");
    return;
  }

  const [photos, rolls] = await Promise.all([
    prisma.photo.findMany({
      select: { url: true, displayUrl: true, thumbUrl: true },
    }),
    prisma.roll.findMany({
      where: { coverImage: { not: null } },
      select: { coverImage: true },
    }),
  ]);

  const keep = new Set<string>();
  for (const photo of photos) {
    for (const url of [photo.url, photo.displayUrl, photo.thumbUrl]) {
      if (url) derivativesOf(url).forEach((name) => keep.add(name));
    }
  }
  for (const roll of rolls) {
    if (roll.coverImage) {
      derivativesOf(roll.coverImage).forEach((name) => keep.add(name));
    }
  }

  const orphans: string[] = [];
  let bytes = 0;

  for (const file of files) {
    if (file === ".gitkeep" || file === ".DS_Store") continue;

    const path = join(UPLOAD_DIR, file);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) continue; // leave the legacy covers/ directory alone

    if (!keep.has(file)) {
      orphans.push(file);
      bytes += info.size;
    }
  }

  if (orphans.length === 0) {
    console.log(`No orphans. ${keep.size} referenced filenames, all accounted for.`);
    return;
  }

  console.log(
    `${orphans.length} orphaned file(s), ${(bytes / 1024 / 1024).toFixed(1)}MB:\n`
  );
  orphans.forEach((file) => console.log(`  ${file}`));

  if (!shouldDelete) {
    console.log("\nDry run — nothing deleted. Re-run with --delete to remove them.");
    return;
  }

  let deleted = 0;
  for (const file of orphans) {
    try {
      await unlink(join(UPLOAD_DIR, file));
      deleted += 1;
    } catch (error) {
      console.error(`Failed to delete ${file}`, error);
    }
  }

  console.log(`\nDeleted ${deleted} file(s).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
