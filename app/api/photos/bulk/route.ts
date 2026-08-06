import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteImageFiles } from "@/lib/images";

const MAX_BULK = 200;

/**
 * Bulk frame deletion, backing multi-select in the roll editor.
 *
 * Ownership is verified for the whole set before anything is destroyed: a
 * request mixing owned and unowned ids is rejected outright rather than
 * partially applied.
 */
export async function DELETE(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const ids: unknown = body?.ids;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "No frames selected" }, { status: 400 });
    }
    if (ids.length > MAX_BULK) {
      return NextResponse.json(
        { error: `Select at most ${MAX_BULK} frames at a time.` },
        { status: 400 }
      );
    }
    if (ids.some((id) => typeof id !== "string")) {
      return NextResponse.json({ error: "Invalid frame ids" }, { status: 400 });
    }

    const uniqueIds = [...new Set(ids as string[])];

    const owned = await prisma.photo.findMany({
      where: { id: { in: uniqueIds }, roll: { userId: session.user.id } },
      select: { id: true, url: true },
    });

    if (owned.length !== uniqueIds.length) {
      return NextResponse.json(
        { error: "Some frames could not be found." },
        { status: 403 }
      );
    }

    await prisma.photo.deleteMany({ where: { id: { in: uniqueIds } } });
    await Promise.all(owned.map((photo) => deleteImageFiles(photo.url)));

    return NextResponse.json({ deleted: owned.length });
  } catch (error) {
    console.error("Bulk delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
