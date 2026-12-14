import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { discardStagedBatch, stageImage, StageFullError } from "@/lib/stagedImages";
import { imageReadError, readUploadForm } from "@/lib/uploadForm";
import { validateUploadFile } from "@/lib/uploadLimits";
import { FREE_TIER_PHOTO_LIMIT, UPLOAD_ID } from "@/lib/uploadPolicy";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: userId }, select: { emailVerified: true, tier: true },
  });
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const lock = buildUploadVerificationMessage(user);
  if (lock) return NextResponse.json({ error: lock }, { status: 403 });
  const remaining = user.tier === "FREE"
    ? FREE_TIER_PHOTO_LIMIT - await prisma.photo.count({ where: { roll: { userId } } })
    : undefined;
  if (remaining !== undefined && remaining <= 0) {
    return NextResponse.json({ error: "Vault is full." }, { status: 403 });
  }

  const data = await readUploadForm(req);
  if (data instanceof NextResponse) return data;
  const batchId = data.get("batchId");
  const uploadId = data.get("uploadId");
  const file = data.get("file");
  if (typeof batchId !== "string" || !UPLOAD_ID.test(batchId) ||
      typeof uploadId !== "string" || !UPLOAD_ID.test(uploadId) || !(file instanceof File)) {
    return NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  }
  const error = validateUploadFile(file);
  if (error) return NextResponse.json({ error }, { status: 400 });
  try {
    const dateTaken = await stageImage(userId, batchId, uploadId, Buffer.from(await file.arrayBuffer()), req.signal, remaining);
    return NextResponse.json({ staged: true, dateTaken });
  } catch (error) {
    if (error instanceof StageFullError) {
      return NextResponse.json({ error: "Temporary storage is full." }, { status: 409 });
    }
    return imageReadError(file);
  }
}

export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const batchId = new URL(req.url).searchParams.get("batchId");
  if (!batchId || !UPLOAD_ID.test(batchId)) {
    return NextResponse.json({ error: "Invalid batch." }, { status: 400 });
  }
  await discardStagedBatch(session.user.id, batchId);
  return new NextResponse(null, { status: 204 });
}
