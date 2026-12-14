import type { Prisma } from "@prisma/client";

export const ROLL_METADATA_SELECT = {
  isDigital: true,
  sensorFormat: true,
  filmStock: true,
  filmFormat: true,
  frameSize: true,
  camera: true,
  lens: true,
  iso: true,
  lab: true,
} satisfies Prisma.RollSelect;

export const ROLL_CARD_SELECT = {
  id: true,
  pinOrder: true,
  dateDeveloped: true,
  slug: true,
  title: true,
  description: true,
  coverImage: true,
  ...ROLL_METADATA_SELECT,
  _count: { select: { photos: true } },
  photos: {
    take: 1,
    orderBy: [{ orderIndex: "asc" as const }, { createdAt: "asc" as const }],
    select: { url: true, thumbUrl: true, blurDataUrl: true },
  },
} satisfies Prisma.RollSelect;
