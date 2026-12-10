import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteImageFiles, processImage, validateUploadFile } from "@/lib/images";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";

const FREE_TIER_PHOTO_LIMIT = 1000;

/** orderIndex is a Prisma Int: 32-bit signed. */
const MAX_ORDER_INDEX = 2_147_483_647;

/**
 * Single-file upload.
 *
 * This route used to take the whole batch in one request, which meant a
 * 50-file upload was one opaque spinner and a single unreadable file failed
 * all fifty. One file per request gives the client real per-file progress
 * (via XHR upload events, which fetch cannot report) and lets a failure be
 * retried on its own.
 */
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const rollId = formData.get("rollId");
    const file = formData.get("file");
    const requestedIndexField = formData.get("orderIndex");

    if (typeof rollId !== "string" || !rollId) {
      return NextResponse.json({ error: "Missing rollId" }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 });
    }

    // Optional: the position the client queued this file for. Without it the
    // frame is appended, which is what older clients expect.
    let requestedIndex: number | null = null;
    if (requestedIndexField !== null) {
      const parsed =
        typeof requestedIndexField === "string" && /^\d+$/.test(requestedIndexField)
          ? Number(requestedIndexField)
          : NaN;
      if (!Number.isSafeInteger(parsed) || parsed > MAX_ORDER_INDEX) {
        return NextResponse.json({ error: "Invalid orderIndex" }, { status: 400 });
      }
      requestedIndex = parsed;
    }

    const validationError = validateUploadFile(file);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const roll = await prisma.roll.findUnique({
      where: { id: rollId },
      select: {
        userId: true,
        user: { select: { id: true, tier: true, emailVerified: true } },
      },
    });

    if (!roll || roll.userId !== session.user.id) {
      return NextResponse.json({ error: "Roll not found" }, { status: 404 });
    }

    const lockMessage = buildUploadVerificationMessage({
      emailVerified: roll.user.emailVerified,
    });
    if (lockMessage) {
      return NextResponse.json({ error: lockMessage }, { status: 403 });
    }

    if (roll.user.tier === "FREE") {
      const totalPhotos = await prisma.photo.count({
        where: { roll: { userId: roll.user.id } },
      });
      if (totalPhotos >= FREE_TIER_PHOTO_LIMIT) {
        return NextResponse.json(
          {
            error: `Vault is full — the free plan holds ${FREE_TIER_PHOTO_LIMIT} photos. Delete some frames to make room.`,
          },
          { status: 403 }
        );
      }
    }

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

    // Order is assigned inside a transaction rather than read-then-write,
    // because the client uploads several files concurrently and two of them
    // must never end up with the same index.
    //
    // The client sends the position each file was queued for, so a batch
    // keeps its filename order however the uploads finish. That position is
    // used only while it is free. If something already holds it (a tab with
    // a stale frame list, say), the frame is appended instead, as every
    // upload was before, rather than stored as a duplicate.
    const photo = await prisma.$transaction(async (tx) => {
      if (roll.user.tier === "FREE" && await tx.photo.count({ where: { roll: { userId: roll.userId } } }) >= FREE_TIER_PHOTO_LIMIT) return null;
      await tx.roll.update({ where: { id: rollId }, data: { updatedAt: new Date() } });

      let orderIndex = requestedIndex;
      if (
        orderIndex === null ||
        (await tx.photo.count({ where: { rollId, orderIndex } })) > 0
      ) {
        const last = await tx.photo.findFirst({
          where: { rollId },
          orderBy: { orderIndex: "desc" },
          select: { orderIndex: true },
        });
        orderIndex = (last?.orderIndex ?? -1) + 1;
      }

      return tx.photo.create({
        data: {
          rollId,
          url: processed.url,
          displayUrl: processed.displayUrl,
          thumbUrl: processed.thumbUrl,
          width: processed.width,
          height: processed.height,
          blurDataUrl: processed.blurDataUrl,
          orderIndex,
        },
      });
    }).catch(async error => {
      await deleteImageFiles(processed.url);
      throw error;
    });
    if (!photo) {
      await deleteImageFiles(processed.url);
      return NextResponse.json({ error: "Vault is full. Delete frames to make room." }, { status: 403 });
    }
    return NextResponse.json({ photo });
  } catch (error) {
    console.error("Upload error", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
