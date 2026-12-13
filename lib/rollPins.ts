import type { Prisma } from "@prisma/client";

export const MAX_PINNED_ROLLS = 3;
export const PUBLIC_ROLL_FILTER = {
  showOnProfile: true,
  archives: { none: { showOnProfile: false } },
} as const;

/**
 * Do this in the same transaction as each visibility, deletion or pin change.
 * Hidden rolls must not take a slot, and a gap after deletion must not give the
 * next pin the same rank as the last one.
 */
export async function normalizePins(tx: Prisma.TransactionClient, userId: string) {
  const pinned = await tx.roll.findMany({
    where: { userId, pinOrder: { not: null } },
    orderBy: [{ pinOrder: "asc" }, { id: "asc" }],
    select: {
      id: true,
      pinOrder: true,
      showOnProfile: true,
      archives: { where: { showOnProfile: false }, select: { id: true }, take: 1 },
    },
  });
  const visible: { id: string; pinOrder: number }[] = [];
  for (const roll of pinned) {
    const keep = roll.showOnProfile && !roll.archives.length && visible.length < MAX_PINNED_ROLLS;
    const pinOrder = keep ? visible.length + 1 : null;
    if (pinOrder !== roll.pinOrder) {
      await tx.roll.update({ where: { id: roll.id }, data: { pinOrder } });
    }
    if (pinOrder !== null) visible.push({ id: roll.id, pinOrder });
  }
  return visible;
}
