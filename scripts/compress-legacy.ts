import { PrismaClient } from "@prisma/client";
import { readFile, unlink, readdir, writeFile } from "fs/promises";
import { join } from "path";
import sharp from "sharp";
import { deleteImageFiles, processImage, processPhoto, discardPhoto } from "../lib/images";

const prisma = new PrismaClient();
const publicDir = join(process.cwd(), "public");

function legacyUpload(url: string) {
  return /^\/uploads\/(?:covers\/)?[^/\\]+\.[a-z0-9]+$/i.test(url) && !/\.webp$/i.test(url);
}

// Legacy photos can also be cover images. Remove only the original file,
// and only after the last reference has moved to a new URL.
async function removeOriginal(url: string) {
  const [photos, covers, avatars] = await prisma.$transaction([
    prisma.photo.count({ where: { OR: [{ url }, { thumbUrl: url }, { displayUrl: url }] } }),
    prisma.roll.count({ where: { coverImage: url } }),
    prisma.user.count({ where: { avatar: url } }),
  ]);
  if (!photos && !covers && !avatars) await unlink(join(publicDir, url));
}

async function processLegacyImages() {
  const photos = await prisma.photo.findMany({
    where: { originalKey: null },
    select: { id: true, url: true, rollId: true, roll: { select: { downloadsSupported: true } } },
  });
  let photoCount = 0;
  for (const { id, url, rollId, roll } of photos) {
    if (!legacyUpload(url)) continue;
    try {
      // Fresh names avoid collisions between originals like foo.png and
      // foo.jpg. Generate the same derivatives and dimensions as new scans.
      const processed = await processPhoto(await readFile(join(publicDir, url)), {
        keepOriginal: roll.downloadsSupported,
      });
      try {
        await prisma.$transaction([
          prisma.photo.update({ where: { id, url, AND: { originalKey: null } }, data: processed }),
          prisma.roll.updateMany({
            where: { id: rollId, coverImage: url },
            data: { coverImage: processed.url },
          }),
        ]);
      } catch (error) {
        await discardPhoto(processed);
        throw error;
      }
      photoCount++;
      await removeOriginal(url);
    } catch (error) {
      process.exitCode = 1;
      console.error(`Failed to process photo ${id}`, error);
    }
  }

  const rolls = await prisma.roll.findMany({
    where: { coverImage: { not: null } },
    select: { id: true, coverImage: true },
  });
  let coverCount = 0;
  for (const { id, coverImage } of rolls) {
    if (!coverImage || !legacyUpload(coverImage)) continue;
    try {
      const processed = await processImage(await readFile(join(publicDir, coverImage)));
      try {
        await prisma.roll.update({
          where: { id, coverImage },
          data: { coverImage: processed.url },
        });
      } catch (error) {
        await deleteImageFiles(processed.url);
        throw error;
      }
      coverCount++;
      await removeOriginal(coverImage);
    } catch (error) {
      process.exitCode = 1;
      console.error(`Failed to process cover for roll ${id}`, error);
    }
  }

  const demoDir = join(publicDir, "demo");
  const demoFiles = await readdir(demoDir).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  let demoCount = 0;
  for (const file of demoFiles) {
    if (!/\.(jpe?g|png)$/i.test(file)) continue;
    try {
      const oldPath = join(demoDir, file);
      const output = await sharp(oldPath)
        .rotate()
        .resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toBuffer();
      const newPath = join(demoDir, file.replace(/\.[^.]+$/, ".webp"));
      await writeFile(newPath, output, { flag: "wx" });
      await unlink(oldPath);
      demoCount++;
    } catch (error) {
      process.exitCode = 1;
      console.error(`Failed to process demo image ${file}`, error);
    }
  }

  const users = await prisma.user.findMany({
    where: { avatar: { startsWith: "data:image/" } },
    select: { id: true, avatar: true },
  });
  let avatarCount = 0;
  for (const { id, avatar } of users) {
    if (!avatar || !/^data:image\/(jpeg|png);base64,/.test(avatar)) continue;
    try {
      const buffer = Buffer.from(avatar.split(",")[1], "base64");
      if (buffer.length <= 10 * 1024) continue;
      const optimized = await sharp(buffer)
        .rotate()
        .resize({ width: 400, height: 400, fit: "cover", withoutEnlargement: true })
        .webp({ quality: 80, effort: 4 })
        .toBuffer();
      if (optimized.length >= buffer.length) continue;
      const result = await prisma.user.updateMany({
        where: { id, avatar },
        data: { avatar: `data:image/webp;base64,${optimized.toString("base64")}` },
      });
      avatarCount += result.count;
    } catch (error) {
      process.exitCode = 1;
      console.error(`Failed to process avatar for user ${id}`, error);
    }
  }

  console.log(
    `Compressed ${photoCount} photos, ${coverCount} covers, ${demoCount} demo assets and ${avatarCount} avatars.`
  );
}

processLegacyImages()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
