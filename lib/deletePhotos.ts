import { deleteImageFiles, derivativePaths } from "./images";
import { prisma } from "./prisma";
import { removeOriginal } from "./originals";

/**
 * Single and bulk deletion share an all-or-nothing ownership check. Keep a
 * legacy roll whose cover points at a deleted frame on first-frame fallback.
 */
export async function deletePhotos(userId: string, ids: string[]) {
  const photos = await prisma.$transaction(async (tx) => {
    const owned = await tx.photo.findMany({
      where: { id: { in: ids }, roll: { userId } },
      select: { url: true, thumbUrl: true, displayUrl: true, rollId: true, originalKey: true },
    });
    if (owned.length !== ids.length) return null;

    const rollIds = [...new Set(owned.map((photo) => photo.rollId))];
    const urls = owned.flatMap(({ url, displayUrl, thumbUrl }) =>
      [url, displayUrl, thumbUrl].filter((value): value is string => Boolean(value))
    );
    await tx.photo.deleteMany({ where: { id: { in: ids } } });
    await tx.roll.updateMany({
      where: { userId, id: { in: rollIds } },
      data: { updatedAt: new Date() },
    });
    await tx.roll.updateMany({
      where: { userId, id: { in: rollIds }, coverImage: { in: urls } },
      data: { coverImage: null },
    });
    return owned;
  });
  if (!photos) return null;
  await Promise.all(photos.map(photo => removeOriginal(photo.originalKey)));
  await deleteUnusedImages(photos.map((photo) => photo.url));
  return photos.length;
}

// Legacy imports sometimes reuse a file as a cover, an avatar or a frame in
// another roll. Check the entire image family before removing any sibling.
// Run after commit, in small batches to stay below SQLite parameter limits.
export async function deleteUnusedImages(candidates: (string | null)[]) {
  const urls = [...new Set(candidates.filter((url): url is string => Boolean(url?.startsWith("/uploads/"))))];
  for (let offset = 0; offset < urls.length; offset += 64) {
    const families = urls.slice(offset, offset + 64).map((url) => {
      const base = url.replace(/(_d|_t)?\.[^./]+$/, "");
      return [url, ...Object.values(derivativePaths(base))];
    });
    const paths = [...new Set(families.flat())];
    try {
      const [photos, covers, avatars] = await prisma.$transaction([
        prisma.photo.findMany({
          where: { OR: [{ url: { in: paths } }, { displayUrl: { in: paths } }, { thumbUrl: { in: paths } }] },
          select: { url: true, displayUrl: true, thumbUrl: true },
        }),
        prisma.roll.findMany({ where: { coverImage: { in: paths } }, select: { coverImage: true } }),
        prisma.user.findMany({ where: { avatar: { in: paths } }, select: { avatar: true } }),
      ]);
      const keep = new Set([
        ...photos.flatMap((photo) => [photo.url, photo.displayUrl, photo.thumbUrl]),
        ...covers.map((roll) => roll.coverImage),
        ...avatars.map((user) => user.avatar),
      ]);
      await Promise.all(families.map((family) =>
        family.some((path) => keep.has(path)) ? undefined : deleteImageFiles(family[0])
      ));
    } catch (error) {
      // The rows were already removed. Leave files for a later orphan sweep.
      console.error("Unable to check remaining image references", error);
    }
  }
}
