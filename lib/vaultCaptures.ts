import { resolvePhotoCamera } from "./digitalCamera";
import { cache } from "react";
import { prisma } from "./prisma";
import { collectionDetails, PHOTO_CAPTURE_SELECT, type PhotoCapture } from "./photoCapture";

// The layout, search and archive selector share this request-scoped lookup.
// Only the owner gets a private index. No URLs or image previews are loaded.
export const vaultCaptures = cache(async (userId: string) => {
  const photos = await prisma.photo.findMany({
    where: { roll: { userId, isDigital: true } },
    select: { rollId: true, ...PHOTO_CAPTURE_SELECT },
    orderBy: { createdAt: "desc" },
  });
  const groups = new Map<string, PhotoCapture[]>();
  const originalNames = new Map<string, Set<string>>();
  for (const raw of photos) {
    const photo = resolvePhotoCamera(raw);
    // Retain the original model codes for private search as well as the display names.
    if (raw.camera && raw.camera !== photo.camera) {
      const names = originalNames.get(raw.rollId) ?? new Set<string>();
      names.add(raw.camera);
      originalNames.set(raw.rollId, names);
    }
    const group = groups.get(photo.rollId);
    if (group) group.push(photo);
    else groups.set(photo.rollId, [photo]);
  }
  function summarize<T extends { id: string; isDigital: boolean }>(roll: T) {
    if (!roll.isDigital) return roll;
    const captures = groups.get(roll.id) ?? [];
    const photoKeywords = new Set(originalNames.get(roll.id));
    for (const photo of captures) {
      for (const item of [photo.camera, photo.lens, photo.sensorFormat, photo.dateTaken, photo.iso && "ISO " + photo.iso]) {
        if (item) photoKeywords.add(item);
      }
    }
    return { ...roll, ...collectionDetails(captures), iso: null, photoKeywords: [...photoKeywords] };
  }
  return { groups, summarize };
});
