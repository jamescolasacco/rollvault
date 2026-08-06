import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteImageFiles } from "@/lib/images";

/** Trim to null so an emptied field clears rather than storing "". */
function text(value: unknown, max = 200): string | null | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed || null;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const roll = await prisma.roll.findUnique({
      where: { id },
      select: { userId: true },
    });

    if (!roll || roll.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await req.json();
    const title = text(body.title, 120);

    if (title !== undefined && !title) {
      return NextResponse.json(
        { error: "A roll needs a title." },
        { status: 400 }
      );
    }

    // ISO is stored as an integer so it can be sorted and filtered on later.
    let iso: number | null | undefined;
    if (body.iso !== undefined) {
      const parsed = Number.parseInt(String(body.iso), 10);
      iso = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 100000) : null;
    }

    const archiveIds: string[] | undefined = Array.isArray(body.archiveIds)
      ? body.archiveIds.filter((v: unknown): v is string => typeof v === "string")
      : undefined;

    // Only connect archives the requester actually owns.
    if (archiveIds?.length) {
      const ownedCount = await prisma.archive.count({
        where: { id: { in: archiveIds }, userId: session.user.id },
      });
      if (ownedCount !== archiveIds.length) {
        return NextResponse.json(
          { error: "Unknown archive." },
          { status: 403 }
        );
      }
    }

    const updated = await prisma.roll.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(body.description !== undefined && {
          description: text(body.description, 600),
        }),
        ...(body.showOnProfile !== undefined && {
          showOnProfile: Boolean(body.showOnProfile),
        }),
        ...(body.dateDeveloped !== undefined && {
          dateDeveloped: body.dateDeveloped ? new Date(body.dateDeveloped) : null,
        }),
        ...(body.filmStock !== undefined && { filmStock: text(body.filmStock, 80) }),
        ...(body.camera !== undefined && { camera: text(body.camera, 80) }),
        ...(body.lens !== undefined && { lens: text(body.lens, 80) }),
        ...(body.lab !== undefined && { lab: text(body.lab, 80) }),
        ...(iso !== undefined && { iso }),
        ...(archiveIds !== undefined && {
          archives: { set: archiveIds.map((archiveId) => ({ id: archiveId })) },
        }),
      },
      include: { archives: { select: { id: true, title: true, showOnProfile: true } } },
    });

    return NextResponse.json(updated);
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

    const { id } = await params;
    const roll = await prisma.roll.findUnique({
      where: { id },
      select: {
        userId: true,
        coverImage: true,
        photos: { select: { url: true } },
      },
    });

    if (!roll || roll.userId !== session.user.id) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await prisma.roll.delete({ where: { id } });

    // Sweep every derivative, plus the custom cover — the previous version
    // unlinked only photo.url, so display/thumb files and covers were left
    // behind on every roll deletion.
    await Promise.all([
      ...roll.photos.map((photo) => deleteImageFiles(photo.url)),
      deleteImageFiles(roll.coverImage),
    ]);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Roll delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
