import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { deletePhotos } from "@/lib/deletePhotos";
import { prisma } from "@/lib/prisma";
import { parseCapturePatch, PHOTO_CAPTURE_SELECT } from "@/lib/photoCapture";
import { MAX_BULK_DELETE } from "@/lib/uploadLimits";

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

    const body = await req.json().catch(() => null);
    const ids: unknown = body?.ids;

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "No frames selected" }, { status: 400 });
    }
    if (ids.length > MAX_BULK_DELETE) {
      return NextResponse.json(
        { error: `Select at most ${MAX_BULK_DELETE} frames at a time.` },
        { status: 400 }
      );
    }
    if (ids.some((id) => typeof id !== "string")) {
      return NextResponse.json({ error: "Invalid frame ids" }, { status: 400 });
    }

    const uniqueIds = [...new Set(ids as string[])];

    const deleted = await deletePhotos(session.user.id, uniqueIds);
    if (!deleted) {
      return NextResponse.json(
        { error: "Some frames could not be found." },
        { status: 403 }
      );
    }

    return NextResponse.json({ deleted });
  } catch (error) {
    console.error("Bulk delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}

// Single-frame and multi-select edits use the same transaction. A stale
// selection or an ID from another collection rejects the entire batch.
export async function PATCH(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json().catch(() => null);
    const ids: unknown = body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > MAX_BULK_DELETE ||
      ids.some((id) => typeof id !== "string" || !id || id.length > 128) || new Set(ids).size !== ids.length) {
      return NextResponse.json({ error: `Select 1 to ${MAX_BULK_DELETE} photos.` }, { status: 400 });
    }
    const patch = parseCapturePatch(body.changes);
    if ("error" in patch) return NextResponse.json({ error: patch.error }, { status: 400 });

    const photos = await prisma.$transaction(async (tx) => {
      const where = { id: { in: ids as string[] }, roll: { userId, isDigital: true } };
      const owned = await tx.photo.findMany({ where, select: { rollId: true } });
      if (owned.length !== ids.length || owned.some((p) => p.rollId !== owned[0].rollId)) return null;

      const rollId = owned[0].rollId;
      const updated = await tx.photo.updateMany({ where, data: patch.data });
      if (updated.count !== ids.length) throw new Error("Selection changed during update");
      await tx.roll.update({ where: { id: rollId, userId }, data: { updatedAt: new Date() } });
      return tx.photo.findMany({ where, select: { id: true, ...PHOTO_CAPTURE_SELECT } });
    });
    if (!photos) {
      return NextResponse.json({ error: "Select photos from a single digital collection you own." }, { status: 403 });
    }
    return NextResponse.json({ photos });
  } catch (error) {
    console.error("Photo details update failed", error);
    return NextResponse.json({ error: "Couldn’t update photo details." }, { status: 500 });
  }
}
