import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { editorPhoto } from "@/lib/originals";
import { deletePhotos } from "@/lib/deletePhotos";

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
    const userId = session.user.id;
    const caption = (await req.json().catch(() => null))?.caption;
    if (typeof caption !== "string" || caption.trim().length > 300) {
      return NextResponse.json({ error: "Use a caption of up to 300 characters." }, { status: 400 });
    }

    const photo = await prisma.$transaction(async (tx) => {
      const owned = await tx.photo.findUnique({
        where: { id, roll: { userId } },
        select: { rollId: true },
      });
      if (!owned) return null;
      await tx.roll.update({ where: { id: owned.rollId }, data: { updatedAt: new Date() } });
      return tx.photo.update({ where: { id }, data: { caption: caption.trim() || null } });
    });
    if (!photo) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json({ photo: editorPhoto(photo) });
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
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    if (!await deletePhotos(session.user.id, [id])) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Photo delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
