import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!session.user.emailVerified) {
      return NextResponse.json({ error: "Email verification required." }, { status: 403 });
    }

    const userId = session.user.id;
    const body = await req.json().catch(() => null);
    const updates = body?.updates;
    const previous = body?.previousOrder;
    if (!Array.isArray(updates) || !updates.length) {
      return NextResponse.json({ error: "No frames to reorder." }, { status: 400 });
    }
    if (previous !== undefined && (!Array.isArray(previous) || previous.length !== updates.length)) {
      return NextResponse.json({ error: "Invalid previous order." }, { status: 400 });
    }

    // The editor submits a complete, zero-based permutation of one roll.
    // Accepting gaps or duplicate positions can scramble the next reload.
    const positions = new Map<string, number>();
    const used = new Set<number>();
    for (const update of updates) {
      if (
        !update || typeof update.id !== "string" || !update.id ||
        positions.has(update.id) || !Number.isInteger(update.orderIndex) ||
        update.orderIndex < 0 || update.orderIndex >= updates.length || used.has(update.orderIndex)
      ) {
        return NextResponse.json({ error: "Invalid frame order." }, { status: 400 });
      }
      positions.set(update.id, update.orderIndex);
      used.add(update.orderIndex);
    }

    const saved = await prisma.$transaction(async (tx) => {
      const first = await tx.photo.findUnique({
        where: { id: updates[0].id, roll: { userId } },
        select: { rollId: true },
      });
      if (!first) return false;
      const { rollId } = first;
      const photos = await tx.photo.findMany({
        where: { rollId },
        orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
        select: { id: true, orderIndex: true },
      });
      if (
        photos.length !== positions.size ||
        photos.some(({ id }, i) => !positions.has(id) || (previous && previous[i] !== id))
      ) {
        return false;
      }

      for (const photo of photos) {
        const orderIndex = positions.get(photo.id);
        if (orderIndex !== photo.orderIndex) {
          await tx.photo.update({ where: { id: photo.id }, data: { orderIndex } });
        }
      }
      await tx.roll.update({ where: { id: rollId }, data: { updatedAt: new Date() } });
      return true;
    });

    if (!saved) {
      return NextResponse.json(
        { error: "This roll has changed. Refresh it before reordering frames." },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Bulk reorder error", error);
    return NextResponse.json({ error: "Reorder failed" }, { status: 500 });
  }
}
