import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteUnusedImages } from "@/lib/deletePhotos";
import { removeOriginal } from "@/lib/originals";
import { parseRollDetails } from "@/lib/rollDetails";
import { normalizePins } from "@/lib/rollPins";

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
    const body = await req.json().catch(() => null);
    const patch = parseRollDetails(body);
    if ("error" in patch) {
      return NextResponse.json({ error: patch.error }, { status: 400 });
    }
    const { data, archiveIds } = patch;
    const { previousArchiveIds, previousShowOnProfile } = body;
    if (
      (previousArchiveIds !== undefined && !Array.isArray(previousArchiveIds)) ||
      (previousShowOnProfile !== undefined && typeof previousShowOnProfile !== "boolean")
    ) {
      return NextResponse.json({ error: "Invalid previous settings." }, { status: 400 });
    }

    return await prisma.$transaction(async (tx) => {
      const roll = await tx.roll.findUnique({
        where: { id, userId },
        select: { isDigital: true, showPhotoDetails: true, showOnProfile: true, downloadsSupported: true, allowDownloads: true, archives: { select: { id: true } } },
      });
      if (!roll) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      if (data.allowDownloads && !roll.downloadsSupported) {
        return NextResponse.json({ error: "Downloads are only available for new rolls." }, { status: 400 });
      }
      if (body.previousAllowDownloads !== undefined && body.previousAllowDownloads !== roll.allowDownloads) {
        return NextResponse.json({ error: "Downloads changed elsewhere. Refresh this roll and try again." }, { status: 409 });
      }
      if (body.previousShowPhotoDetails !== undefined && body.previousShowPhotoDetails !== roll.showPhotoDetails) {
        return NextResponse.json({ error: "Photo visibility changed elsewhere. Refresh and try again." }, { status: 409 });
      }
      if (body.previousIsDigital !== undefined && body.previousIsDigital !== roll.isDigital) {
        return NextResponse.json({ error: "The roll type changed elsewhere. Refresh this roll and try again." }, { status: 409 });
      }
      if (data.isDigital === undefined && (roll.isDigital
        ? data.filmStock || data.filmFormat || data.frameSize || data.lab
        : data.sensorFormat || data.dateTaken)) {
        return NextResponse.json({ error: "These details don’t match the roll type." }, { status: 400 });
      }

      // A medium change must not silently turn a development date into an
      // export date (or vice versa), or carry over the previous equipment.
      if (data.isDigital !== undefined && data.isDigital !== roll.isDigital) {
        data.dateDeveloped ??= null;
        data.camera ??= null;
        data.lens ??= null;
        data.iso ??= null;
      }

      // An older details dialog must never silently undo an unlisting or
      // disconnect an archive added in another tab.
      if (
        (previousShowOnProfile !== undefined && previousShowOnProfile !== roll.showOnProfile) ||
        (previousArchiveIds && (previousArchiveIds.length !== roll.archives.length ||
          roll.archives.some((archive) => !previousArchiveIds.includes(archive.id))))
      ) {
        return NextResponse.json(
          { error: "The visibility or archives changed elsewhere. Refresh this roll and try again." },
          { status: 409 }
        );
      }

      if (archiveIds) {
        const ownedCount = await tx.archive.count({ where: { id: { in: archiveIds }, userId } });
        if (ownedCount !== archiveIds.length) {
          return NextResponse.json({ error: "Unknown archive." }, { status: 403 });
        }
      }

      const updated = await tx.roll.update({
        where: { id },
        data: {
          ...data,
          // An explicit date, clear, or medium change ends first-batch autofill.
          ...(data.dateDeveloped !== undefined && { autoExportBatchId: null }),
          ...(archiveIds && { archives: { set: archiveIds.map((id) => ({ id })) } }),
        },
        include: { archives: { select: { id: true, title: true, showOnProfile: true } } },
      });

      if (updated.pinOrder !== null) {
        const pins = await normalizePins(tx, userId);
        updated.pinOrder = pins.find((pin) => pin.id === id)?.pinOrder ?? null;
      }
      return NextResponse.json(updated);
    });
  } catch (error) {
    console.error("Roll update error", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { id } = await params;
    // Collect the files in the same transaction as the cascade. A concurrent
    // upload either belongs to this snapshot or fails and cleans itself up.
    const roll = await prisma.$transaction(async (tx) => {
      const current = await tx.roll.findUnique({
        where: { id, userId },
        select: {
          pinOrder: true,
          coverImage: true,
          photos: { select: { url: true, originalKey: true } },
        },
      });
      if (!current) return null;
      await tx.roll.delete({ where: { id } });
      if (current.pinOrder !== null) await normalizePins(tx, userId);
      return current;
    });

    if (!roll) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await deleteUnusedImages([...roll.photos.map((photo) => photo.url), roll.coverImage]);
    await Promise.all(roll.photos.map(photo => removeOriginal(photo.originalKey)));

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Roll delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
