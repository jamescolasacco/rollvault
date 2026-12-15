/**
 * Remove upload files that no longer belong to any photo, roll cover or avatar.
 *
 *   npx tsx scripts/sweep-orphans.ts          # report only
 *   npx tsx scripts/sweep-orphans.ts --delete # actually remove them
 *
 * Files written in the last hour are left for the next sweep. Uploads and
 * backfills finish writing files before committing their database rows.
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

import { ORIGINALS_DIR } from "../lib/originals";
import { UPLOAD_ID } from "../lib/uploadPolicy";
import { PrismaClient } from "@prisma/client";
import { readdir, unlink, lstat } from "fs/promises";
import { basename, join } from "path";

const prisma = new PrismaClient();
const UPLOAD_DIR = join(process.cwd(), "public", "uploads");
const GRACE_MS = 60 * 60 * 1000;

/** Every derivative that a single stored URL legitimately owns. */
function derivativesOf(url: string): string[] {
  const file = basename(url);
  const base = file.replace(/(_d|_t)?\.[^.]+$/, "");
  return [file, `${base}.webp`, `${base}_d.webp`, `${base}_t.webp`];
}

async function main() {
  const shouldDelete = process.argv.includes("--delete");
  const cutoff = Date.now() - GRACE_MS;

  const list = (dir: string) => readdir(dir).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  const [files, originals] = await Promise.all([list(UPLOAD_DIR), list(ORIGINALS_DIR)]);

  const [photos, rolls, users] = await prisma.$transaction([
    prisma.photo.findMany({
      select: { url: true, displayUrl: true, thumbUrl: true, originalKey: true },
    }),
    prisma.roll.findMany({
      where: { coverImage: { not: null } },
      select: { coverImage: true },
    }),
    prisma.user.findMany({
      where: { avatar: { startsWith: "/uploads/" } },
      select: { avatar: true },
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
  for (const user of users) {
    if (user.avatar) derivativesOf(user.avatar).forEach((name) => keep.add(name));
  }

  const owned = new Set(photos.map(photo => photo.originalKey));
  const candidates = [
    ...files.filter(file => !file.startsWith(".") && !keep.has(file)).map(file => join(UPLOAD_DIR, file)),
    ...originals.filter(file => {
      const key = file.slice(0, -4);
      return file.endsWith(".jpg") && UPLOAD_ID.test(key) && !owned.has(key);
    }).map(file => join(ORIGINALS_DIR, file)),
  ];
  const orphans: string[] = [];
  let bytes = 0;
  let recent = 0;

  for (const path of candidates) {
    const info = await lstat(path).catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return null;
    });
    if (!info?.isFile()) continue; // leave the legacy covers/ directory alone

    if (info.mtimeMs >= cutoff) {
      recent++;
      continue;
    }
    orphans.push(path);
    bytes += info.size;
  }

  if (recent) console.log(`Skipping ${recent} file(s) modified in the past hour.`);
  if (orphans.length === 0) {
    console.log("No orphaned files eligible for deletion.");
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
  for (const path of orphans) {
    try {
      const info = await lstat(path);
      if (!info.isFile() || info.mtimeMs >= cutoff) continue;
      await unlink(path);
      deleted += 1;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      process.exitCode = 1;
      console.error(`Failed to delete ${path}`, error);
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
