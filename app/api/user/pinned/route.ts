import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MAX_PINNED_ROLLS, normalizePins, PUBLIC_ROLL_FILTER } from "@/lib/rollPins";

export async function PUT(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Sign in to edit your pins." }, { status: 401 });
    }
    if (!session.user.emailVerified) {
      return NextResponse.json({ error: "Email verification required." }, { status: 403 });
    }

    const userId = session.user.id;
    const body = await req.json().catch(() => null);
    const updates = body?.updates;
    const expected = body?.previousPins;
    const invalid = () => NextResponse.json({ error: "Invalid pin order." }, { status: 400 });
    if (!Array.isArray(updates) || !updates.length || (expected !== undefined && !Array.isArray(expected))) {
      return invalid();
    }

    const changes = new Map<string, number | null>();
    for (const update of updates) {
      const { id, pinOrder } = update ?? {};
      if (
        typeof id !== "string" || !id || changes.has(id) ||
        (pinOrder !== null && (!Number.isInteger(pinOrder) || pinOrder < 1 || pinOrder > MAX_PINNED_ROLLS))
      ) return invalid();
      changes.set(id, pinOrder);
    }
    const pinIds = [...changes].filter(([, order]) => order !== null).map(([id]) => id);
    if (pinIds.length > MAX_PINNED_ROLLS) return invalid();

    return await prisma.$transaction(async (tx) => {
      const owned = await tx.roll.count({ where: { userId, id: { in: [...changes.keys()] } } });
      if (owned !== changes.size) {
        return NextResponse.json({ error: "One of those rolls is unavailable." }, { status: 403 });
      }
      if (pinIds.length && (await tx.roll.count({
        where: { userId, id: { in: pinIds }, ...PUBLIC_ROLL_FILTER },
      })) !== pinIds.length) {
        return NextResponse.json({ error: "Only rolls visible on your profile can be pinned." }, { status: 400 });
      }

      const current = await normalizePins(tx, userId);
      if (expected && (expected.length !== current.length || current.some((roll, i) => expected[i] !== roll.id))) {
        return NextResponse.json({ error: "Your pins changed elsewhere. Check the new order and try again." }, { status: 409 });
      }

      // Validate the full result even if a client sends just one changed row.
      const orders = [
        ...current.filter((roll) => !changes.has(roll.id)).map((roll) => roll.pinOrder),
        ...pinIds.map((id) => changes.get(id)!),
      ].sort((a, b) => a - b);
      if (orders.length > MAX_PINNED_ROLLS || orders.some((order, i) => order !== i + 1)) return invalid();

      for (const [id, pinOrder] of changes) {
        const previous = current.find((roll) => roll.id === id)?.pinOrder ?? null;
        // Untouched rolls should keep their original "last edited" date.
        if (previous !== pinOrder) await tx.roll.update({ where: { id, userId }, data: { pinOrder } });
      }
      return NextResponse.json({ success: true });
    });
  } catch (error) {
    console.error("Pin update error", error);
    return NextResponse.json({ error: "Couldn't save pins." }, { status: 500 });
  }
}
