import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteImageFiles } from "@/lib/images";

/**
 * Canonical single-photo endpoint.
 *
 * Both caption edits and deletes live here. They were previously split
 * across /api/photos (query-param delete, row only) and /api/photos/[id]
 * (delete + unlink), and the editor called both in sequence — so the row
 * went first and the unlink then 404'd, orphaning every deleted file.
 */

async function authorize(id: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: "Unauthorized", status: 401 } as const;

  const photo = await prisma.photo.findUnique({
    where: { id },
    select: {
      id: true,
      url: true,
      displayUrl: true,
      thumbUrl: true,
      rollId: true,
      roll: { select: { userId: true } },
    },
  });

  if (!photo || photo.roll.userId !== session.user.id) {
    return { error: "Not found", status: 404 } as const;
  }

  return { photo } as const;
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await authorize(id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const body = await req.json();
    const caption =
      typeof body.caption === "string" ? body.caption.trim().slice(0, 300) : undefined;

    if (caption === undefined) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
    }

    const photo = await prisma.photo.update({
      where: { id },
      data: { caption: caption || null },
    });

    return NextResponse.json({ photo });
  } catch (error) {
    console.error("Photo update error", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await authorize(id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const { photo } = result;

    await prisma.photo.delete({ where: { id } });
    await deleteImageFiles(photo.url);

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Photo delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
