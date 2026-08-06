import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const MAX_PINNED_ROLLS = 3;

/**
 * Pin or unpin a roll.
 *
 * pinOrder is kept dense (1..n) on both paths so the profile can order by it
 * directly and the bulk endpoint's uniqueness check always holds.
 */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { id } = await params;
    const { isPinned } = await req.json();

    const roll = await prisma.roll.findUnique({
      where: { id },
      select: { userId: true, pinOrder: true, showOnProfile: true },
    });

    if (!roll || roll.userId !== userId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (isPinned) {
      if (roll.pinOrder !== null) {
        return NextResponse.json({ pinOrder: roll.pinOrder });
      }

      // An unlisted roll can't lead a public profile.
      if (!roll.showOnProfile) {
        return NextResponse.json(
          { error: "Make this roll visible on your profile before pinning it." },
          { status: 400 }
        );
      }

      const pinnedCount = await prisma.roll.count({
        where: { userId, pinOrder: { not: null } },
      });

      if (pinnedCount >= MAX_PINNED_ROLLS) {
        return NextResponse.json(
          { error: `You can pin up to ${MAX_PINNED_ROLLS} rolls. Unpin one to make room.` },
          { status: 400 }
        );
      }

      const updated = await prisma.roll.update({
        where: { id },
        data: { pinOrder: pinnedCount + 1 },
        select: { pinOrder: true },
      });

      return NextResponse.json({ pinOrder: updated.pinOrder });
    }

    if (roll.pinOrder === null) {
      return NextResponse.json({ pinOrder: null });
    }

    const remaining = await prisma.roll.findMany({
      where: { userId, pinOrder: { not: null }, id: { not: id } },
      orderBy: { pinOrder: "asc" },
      select: { id: true },
    });

    await prisma.$transaction([
      prisma.roll.update({ where: { id }, data: { pinOrder: null } }),
      ...remaining.map((entry, index) =>
        prisma.roll.update({
          where: { id: entry.id },
          data: { pinOrder: index + 1 },
        })
      ),
    ]);

    return NextResponse.json({ pinOrder: null });
  } catch (error) {
    console.error("Pin toggle error", error);
    return NextResponse.json({ error: "Couldn't update the pin." }, { status: 500 });
  }
}
