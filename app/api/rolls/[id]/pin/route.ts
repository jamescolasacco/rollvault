import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MAX_PINNED_ROLLS, normalizePins, PUBLIC_ROLL_FILTER } from "@/lib/rollPins";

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
    const isPinned = (await req.json().catch(() => null))?.isPinned;
    if (typeof isPinned !== "boolean") {
      return NextResponse.json({ error: "Invalid pin preference." }, { status: 400 });
    }

    // Check visibility and count inside the write transaction. Two tabs
    // pinning at once must not both claim the last available slot.
    return await prisma.$transaction(async (tx) => {
      const roll = await tx.roll.findUnique({
        where: { id, userId },
        select: { pinOrder: true },
      });
      if (!roll) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      if (!isPinned && roll.pinOrder !== null) {
        await tx.roll.update({ where: { id }, data: { pinOrder: null } });
      }
      const pins = await normalizePins(tx, userId);
      if (!isPinned) return NextResponse.json({ pinOrder: null });

      const current = pins.find((pin) => pin.id === id);
      if (current) return NextResponse.json({ pinOrder: current.pinOrder });

      const visible = await tx.roll.count({ where: { id, userId, ...PUBLIC_ROLL_FILTER } });
      if (!visible) {
        return NextResponse.json(
          { error: "Make this roll and its archives visible on your profile before pinning it." },
          { status: 400 }
        );
      }
      if (pins.length >= MAX_PINNED_ROLLS) {
        return NextResponse.json(
          { error: `You can pin up to ${MAX_PINNED_ROLLS} rolls. Unpin one to make room.` },
          { status: 400 }
        );
      }

      const pinOrder = pins.length + 1;
      await tx.roll.update({ where: { id }, data: { pinOrder } });
      return NextResponse.json({ pinOrder });
    });
  } catch (error) {
    console.error("Pin toggle error", error);
    return NextResponse.json({ error: "Couldn't update the pin." }, { status: 500 });
  }
}
