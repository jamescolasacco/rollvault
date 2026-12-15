import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { claimStagedImage } from "@/lib/stagedImages";
import { AWAITING_FIRST_BATCH, FREE_TIER_PHOTO_LIMIT, MAX_ORDER_INDEX, UPLOAD_ID, photoUploadId } from "@/lib/uploadPolicy";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { discardPhoto, processPhoto, validateUploadFile, type ProcessedPhoto } from "@/lib/images";
import { editorPhoto } from "@/lib/originals";
import { resolvePhotoCamera } from "@/lib/digitalCamera";
import { importCapture } from "@/lib/importCapture";
import { imageReadError, readUploadForm } from "@/lib/uploadForm";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";

function vaultFull() {
  return NextResponse.json(
    { error: `Vault is full — the free plan holds ${FREE_TIER_PHOTO_LIMIT} photos. Delete some frames to make room.` },
    { status: 403 }
  );
}

export async function POST(req: Request) {
  let pendingFile: ProcessedPhoto | null = null;
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await readUploadForm(req);
    if (formData instanceof NextResponse) return formData;
    const rollId = formData.get("rollId");
    const file = formData.get("file");
    const requestedIndexField = formData.get("orderIndex");
    const uploadId = formData.get("uploadId");

    if (typeof rollId !== "string" || !rollId) {
      return NextResponse.json({ error: "Missing rollId" }, { status: 400 });
    }
    const batchId = formData.get("batchId");
    if (batchId !== null && (typeof batchId !== "string" || !UPLOAD_ID.test(batchId) ||
        uploadId === null || (file !== null && !(file instanceof File)))) {
      return NextResponse.json({ error: "Invalid upload batch." }, { status: 400 });
    }

    // A retry after a lost response must not create a second frame. Scope the
    // optional upload key to the roll and keep the database's UUID format.
    let id: string | undefined;
    if (uploadId !== null) {
      if (typeof uploadId !== "string" || !UPLOAD_ID.test(uploadId)) {
        return NextResponse.json({ error: "Invalid upload id." }, { status: 400 });
      }
      id = photoUploadId(rollId, uploadId);
    }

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

    const source = file instanceof File ? file : batchId && uploadId ? { batchId, uploadId } : null;
    if (!source) return NextResponse.json({ error: "Missing file" }, { status: 400 });
    if (source instanceof File) {
      const error = validateUploadFile(source);
      if (error) return NextResponse.json({ error }, { status: 400 });
    }

    const userId = session.user.id;
    const roll = await prisma.roll.findUnique({
      where: { id: rollId, userId },
      select: { isDigital: true, downloadsSupported: true, user: { select: { tier: true, emailVerified: true } } },
    });

    if (!roll) {
      return NextResponse.json({ error: "Roll not found" }, { status: 404 });
    }
    const lockMessage = buildUploadVerificationMessage(roll.user);
    if (lockMessage) {
      return NextResponse.json({ error: lockMessage }, { status: 403 });
    }
    if (id) {
      const existing = await prisma.photo.findUnique({ where: { id, rollId } });
      if (existing) return NextResponse.json({ photo: editorPhoto(roll.isDigital ? resolvePhotoCamera(existing) : existing) });
    }
    const isFree = roll.user.tier === "FREE";
    const owned = { roll: { userId } };
    if (isFree && await prisma.photo.count({ where: owned }) >= FREE_TIER_PHOTO_LIMIT) {
      return vaultFull();
    }

    let processed;
    if (source instanceof File) {
      try {
        const buffer = Buffer.from(await source.arrayBuffer());
        const capture = roll.isDigital ? await importCapture(buffer).catch(() => ({})) : {};
        processed = { ...await processPhoto(buffer, { keepOriginal: roll.downloadsSupported }), ...capture };
      } catch {
        return imageReadError(source);
      }
    } else {
      processed = await claimStagedImage(userId, source.batchId, source.uploadId, roll.isDigital, roll.downloadsSupported);
      if (!processed) {
        return NextResponse.json({ error: "Temporary upload expired." }, { status: 410 });
      }
    }
    pendingFile = processed;

    // A batch can finish out of order. Reserve the client's requested slot
    // when free, falling back to append if another upload already claimed it.
    const result = await prisma.$transaction(async (tx) => {
      if (id) {
        const existing = await tx.photo.findUnique({ where: { id, rollId } });
        if (existing) return { photo: existing };
      }
      if (isFree && await tx.photo.count({ where: owned }) >= FREE_TIER_PHOTO_LIMIT) {
        return { error: vaultFull() };
      }

      let orderIndex = requestedIndex;
      if (orderIndex === null || await tx.photo.count({ where: { rollId, orderIndex } })) {
        const last = await tx.photo.findFirst({
          where: { rollId },
          orderBy: { orderIndex: "desc" },
          select: { orderIndex: true },
        });
        orderIndex = (last?.orderIndex ?? -1) + 1;
        if (orderIndex > MAX_ORDER_INDEX) {
          return { error: NextResponse.json({ error: "Reorder this roll before adding more frames." }, { status: 409 }) };
        }
      }
      // Read the current date inside the write transaction. Other photos can
      // finish out of order, or the owner may have set or cleared it meanwhile.
      const current = await tx.roll.findUnique({
        where: { id: rollId, userId, isDigital: roll.isDigital },
        select: { dateDeveloped: true, autoExportBatchId: true },
      });
      if (!current) {
        return { error: NextResponse.json({ error: "The roll changed during upload. Refresh and try again." }, { status: 409 }) };
      }
      const photo = await tx.photo.create({ data: { id, rollId, ...processed, orderIndex } });
      const selection = batchId ?? uploadId ?? photo.id;
      const initial = roll.isDigital && (current.autoExportBatchId === AWAITING_FIRST_BATCH ||
        current.autoExportBatchId === selection);
      const day = initial && photo.dateTaken ? new Date(photo.dateTaken) : null;
      await tx.roll.update({
        where: { id: rollId },
        data: {
          updatedAt: new Date(),
          ...(initial && { autoExportBatchId: selection }),
          ...(day && (!current.dateDeveloped || day < current.dateDeveloped) && { dateDeveloped: day }),
        },
        select: { id: true },
      });
      return { photo };
    });

    if (result.error) return result.error;
    if (result.photo.url === processed.url) pendingFile = null;
    return NextResponse.json({ photo: editorPhoto(roll.isDigital ? resolvePhotoCamera(result.photo) : result.photo) });
  } catch (error) {
    console.error("Upload error", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  } finally {
    // A concurrent retry or a database failure can leave new files unused.
    if (pendingFile) await discardPhoto(pendingFile);
  }
}
