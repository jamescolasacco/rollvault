import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteUnusedImages } from "@/lib/deletePhotos";
import { deleteImageFiles, processImage, validateUploadFile } from "@/lib/images";
import { imageReadError, readUploadForm } from "@/lib/uploadForm";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";

type Context = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Context) {
  return updateCover((await params).id, req);
}

export async function DELETE(_req: Request, { params }: Context) {
  return updateCover((await params).id, null);
}

/** A null request switches back to the first frame. */
async function updateCover(id: string, req: Request | null) {
  let pendingFile: string | null = null;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userId = session.user.id;
    const roll = await prisma.roll.findUnique({
      where: { id, userId },
      select: { coverImage: true, user: { select: { emailVerified: true } } },
    });
    if (!roll) return NextResponse.json({ error: "Not found" }, { status: 404 });

    let cover;
    if (req) {
      const lockMessage = buildUploadVerificationMessage(roll.user);
      if (lockMessage) return NextResponse.json({ error: lockMessage }, { status: 403 });

      const form = await readUploadForm(req);
      if (form instanceof NextResponse) return form;
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }
      const validationError = validateUploadFile(file);
      if (validationError) {
        return NextResponse.json({ error: validationError }, { status: 400 });
      }
      try {
        cover = await processImage(Buffer.from(await file.arrayBuffer()));
        pendingFile = cover.url;
      } catch {
        return imageReadError(file);
      }
    }

    const previous = roll.coverImage;
    const coverImage = cover?.url ?? null;
    // A second tab may have deleted this roll or already replaced the cover.
    const result = await prisma.roll.updateMany({
      where: { id, userId, coverImage: previous },
      data: { coverImage },
    });
    if (!result.count) {
      return NextResponse.json(
        { error: "This roll changed during the upload. Refresh and try again." },
        { status: 409 }
      );
    }
    pendingFile = null;
    await deleteUnusedImages([previous]);
    return NextResponse.json({ roll: { id, coverImage }, cover });
  } catch (error) {
    console.error("Cover update error", error);
    return NextResponse.json({ error: "Cover update failed" }, { status: 500 });
  } finally {
    if (pendingFile) await deleteImageFiles(pendingFile);
  }
}
