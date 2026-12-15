import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { join } from "node:path";
import sharp from "sharp";
import { authOptions } from "@/lib/auth";
import { UPLOAD_DIR } from "@/lib/images";
import { removeOriginal, saveOriginal } from "@/lib/originals";
import { prisma } from "@/lib/prisma";
import { readUploadForm } from "@/lib/uploadForm";
import { validateUploadFile } from "@/lib/uploadLimits";

const conflict = () => NextResponse.json({ error: "This photo changed. Refresh the roll and try again." }, { status: 409 });

// Older frames only have a resized, lossy preview. Compare small upright
// samples so an accidental file selection cannot publish an unrelated JPG.
async function matchesFrame(buffer: Buffer, url: string) {
  const name = /^\/uploads\/([\w.-]+)$/.exec(url)?.[1];
  if (!name || name.startsWith(".")) return false;
  const stored = sharp(join(UPLOAD_DIR, name));
  const original = sharp(buffer, { failOn: "truncated" });
  const [before, after] = await Promise.all([stored.metadata(), original.metadata()]);
  if (after.format !== "jpeg") return false;
  const { width, height } = before.autoOrient;
  const size = after.autoOrient;
  if (size.width < width || size.height < height ||
      Math.abs(size.width * height - size.height * width) > Math.max(size.width, size.height)) return false;
  const sample = (image: typeof original) => image.rotate().resize(48, 48, { fit: "fill" })
    .removeAlpha().toColourspace("srgb").raw().toBuffer();
  const [a, b] = await Promise.all([sample(stored), sample(original)]);
  let error = 0;
  for (let i = 0; i < a.length; i++) error += (a[i] - b[i]) ** 2;
  return error / a.length <= 8 ** 2;
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const where = { id, roll: { userId, user: { emailVerified: true } } };
  const photo = await prisma.photo.findUnique({ where, select: { originalKey: true, url: true } });
  if (!photo) return NextResponse.json({ error: "Photo not found." }, { status: 404 });
  if (photo.originalKey) return conflict();
  const form = await readUploadForm(req);
  if (form instanceof NextResponse) return form;
  const file = form.get("file");
  if (!(file instanceof File) || file.type !== "image/jpeg") {
    return NextResponse.json({ error: "Choose the original JPG." }, { status: 400 });
  }
  const error = validateUploadFile(file);
  if (error) return NextResponse.json({ error }, { status: 400 });
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!await matchesFrame(buffer, photo.url).catch(() => false)) {
    return NextResponse.json({ error: "Choose the full-resolution JPG that matches this frame." }, { status: 400 });
  }

  let pending;
  try {
    pending = await saveOriginal(buffer);
    const { count } = await prisma.photo.updateMany({
      where: { ...where, url: photo.url, originalKey: null },
      data: { originalKey: pending },
    });
    if (!count) return conflict();
    pending = undefined;
    return NextResponse.json({ hasOriginal: true });
  } catch (error) {
    console.error("Could not attach original", error);
    return NextResponse.json({ error: "Couldn’t save the original. Try again." }, { status: 500 });
  } finally {
    if (pending) await removeOriginal(pending);
  }
}
