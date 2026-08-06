import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteImageFiles, processImage, validateUploadFile } from "@/lib/images";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";

/**
 * Custom roll cover.
 *
 * Two fixes over the previous version:
 *  - Covers are written flat into /uploads as WebP through the shared
 *    pipeline. They used to go to /uploads/covers/, a nested path the old
 *    single-segment upload route could not serve, so custom covers 404'd
 *    in production while appearing to work in dev.
 *  - Replacing a cover now unlinks the one it replaces. It previously
 *    orphaned the old file on every change.
 */

async function authorizeRoll(id: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return { error: "Unauthorized", status: 401 } as const;

  const roll = await prisma.roll.findUnique({
    where: { id },
    select: {
      userId: true,
      coverImage: true,
      user: { select: { emailVerified: true } },
    },
  });

  if (!roll || roll.userId !== session.user.id) {
    return { error: "Not found", status: 404 } as const;
  }

  const lockMessage = buildUploadVerificationMessage({
    emailVerified: roll.user.emailVerified,
  });
  if (lockMessage) return { error: lockMessage, status: 403 } as const;

  return { roll } as const;
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await authorizeRoll(id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const validationError = validateUploadFile(file);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const previousCover = result.roll.coverImage;
    const buffer = Buffer.from(await file.arrayBuffer());

    let processed;
    try {
      processed = await processImage(buffer);
    } catch {
      return NextResponse.json(
        { error: "That file couldn't be read as an image." },
        { status: 400 }
      );
    }

    const updated = await prisma.roll.update({
      where: { id },
      data: { coverImage: processed.url },
      select: { id: true, coverImage: true },
    });

    if (previousCover && previousCover !== processed.url) {
      await deleteImageFiles(previousCover);
    }

    return NextResponse.json({ roll: updated, cover: processed });
  } catch (error) {
    console.error("Cover upload error", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const result = await authorizeRoll(id);
    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    const previousCover = result.roll.coverImage;

    const updated = await prisma.roll.update({
      where: { id },
      data: { coverImage: null },
      select: { id: true, coverImage: true },
    });

    await deleteImageFiles(previousCover);

    return NextResponse.json({ roll: updated });
  } catch (error) {
    console.error("Cover delete error", error);
    return NextResponse.json({ error: "Delete failed" }, { status: 500 });
  }
}
