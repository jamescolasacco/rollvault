import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizePins } from "@/lib/rollPins";

function isRollList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id) => typeof id === "string" && id.trim());
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid archive details." }, { status: 400 });
    }
    const { title, description, showOnProfile, addRollIds = [], removeRollIds = [] } = body;
    if (title !== undefined && (typeof title !== "string" || !title.trim())) {
      return NextResponse.json({ error: "An archive needs a name." }, { status: 400 });
    }
    if (
      (description != null && typeof description !== "string") ||
      (showOnProfile !== undefined && typeof showOnProfile !== "boolean") ||
      !isRollList(addRollIds) || !isRollList(removeRollIds)
    ) {
      return NextResponse.json({ error: "Invalid archive details." }, { status: 400 });
    }

    const changes = [...addRollIds, ...removeRollIds];
    if (new Set(changes).size !== changes.length) {
      return NextResponse.json({ error: "Check your roll selection." }, { status: 400 });
    }

    return await prisma.$transaction(async (tx) => {
      const archive = await tx.archive.findUnique({
        where: { id, userId },
        select: { showOnProfile: true },
      });
      if (!archive) return NextResponse.json({ error: "Archive not found." }, { status: 404 });
      // A shared collection may have been listed or unlisted in another tab.
      // Do not publish rolls under different conditions than the editor showed.
      if (body.previousVisibility !== undefined && body.previousVisibility !== archive.showOnProfile) {
        return NextResponse.json(
          { error: "The archive visibility changed. Refresh the page and review your changes." },
          { status: 409 }
        );
      }

      // Apply just the changes made here. A concurrent edit to another roll
      // must not be undone by replacing the entire collection.
      if (changes.length) {
        const owned = await tx.roll.count({ where: { userId, id: { in: changes } } });
        if (owned !== changes.length) {
          return NextResponse.json(
            { error: "One of those rolls is unavailable. Refresh and try again." },
            { status: 409 }
          );
        }
      }

      const updated = await tx.archive.update({
        where: { id, userId },
        data: {
          ...(title !== undefined && { title: title.trim().slice(0, 80) }),
          ...(description !== undefined && { description: description?.trim().slice(0, 300) || null }),
          ...(showOnProfile !== undefined && { showOnProfile }),
          ...(changes.length > 0 && {
            rolls: {
              connect: addRollIds.map((id) => ({ id })),
              disconnect: removeRollIds.map((id) => ({ id })),
            },
            updatedAt: new Date(),
          }),
        },
        select: { id: true, title: true, description: true, showOnProfile: true },
      });

      if (!updated.showOnProfile && (archive.showOnProfile || addRollIds.length)) {
        await normalizePins(tx, userId);
      }
      return NextResponse.json({ archive: updated });
    });
  } catch (error) {
    console.error("Archive update error", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    // Only the grouping is deleted. The rolls and their contents survive.
    const { count } = await prisma.archive.deleteMany({ where: { id, userId } });
    if (!count) return NextResponse.json({ error: "Archive not found." }, { status: 404 });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Archive delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
