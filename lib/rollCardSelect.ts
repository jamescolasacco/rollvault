import type { Prisma } from "@prisma/client";

export const ROLL_CARD_SELECT = {
  id: true,
  pinOrder: true,
  slug: true,
  title: true,
  description: true,
  coverImage: true,
  filmStock: true,
  filmFormat: true,
  frameSize: true,
  camera: true,
  lens: true,
  iso: true,
  lab: true,
  _count: { select: { photos: true } },
  photos: {
    take: 1,
    orderBy: [{ orderIndex: "asc" as const }, { createdAt: "asc" as const }],
    select: { url: true, thumbUrl: true, blurDataUrl: true },
  },
} satisfies Prisma.RollSelect;
