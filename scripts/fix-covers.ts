import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function fixCovers() {
  const rolls = await prisma.roll.findMany({
    where: { coverImage: { not: null } },
    select: { id: true, coverImage: true },
  });

  let fixedCount = 0;
  for (const { id, coverImage } of rolls) {
    // Old uploads stored the first Photo.url as the cover. New custom covers
    // live in the same directory, so a path prefix cannot distinguish them.
    // Check both references in the write in case the user changed the cover.
    if (!coverImage) continue;
    const result = await prisma.roll.updateMany({
      where: { id, coverImage, photos: { some: { url: coverImage } } },
      data: { coverImage: null },
    });
    fixedCount += result.count;
  }

  console.log(`Reset ${fixedCount} legacy covers to use the first frame.`);
}

fixCovers().finally(() => prisma.$disconnect());
