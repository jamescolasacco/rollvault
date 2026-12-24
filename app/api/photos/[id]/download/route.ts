import { constants, open } from "node:fs/promises";
import { Readable } from "node:stream";
import { originalPath } from "@/lib/originals";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const headers = {
  "Cache-Control": "private, no-store, no-transform",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
};
const unavailable = () => new Response("Download unavailable.", { status: 404, headers });

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Even a direct, previously copied link must stop working when disabled.
  const photo = await prisma.photo.findUnique({
    where: { id, roll: { downloadsSupported: true, allowDownloads: true } },
    select: { originalKey: true, rollId: true, orderIndex: true, createdAt: true, roll: { select: { title: true } } },
  });
  if (!photo?.originalKey) return unavailable();

  const title = photo.roll.title.normalize("NFKD").replace(/[^a-zA-Z0-9]+/g, "-")
    .slice(0, 80).replace(/^-|-$/g, "") || "RollVault";
  // Match the number shown in the viewer. Deleted frames leave gaps in orderIndex.
  const earlier = await prisma.photo.count({
    where: {
      rollId: photo.rollId,
      OR: [
        { orderIndex: { lt: photo.orderIndex } },
        { orderIndex: photo.orderIndex, createdAt: { lt: photo.createdAt } },
      ],
    },
  });
  const frame = String(earlier + 1).padStart(2, "0");
  let handle;
  try {
    handle = await open(originalPath(photo.originalKey), constants.O_RDONLY | constants.O_NOFOLLOW);
    const info = await handle.stat();
    if (!info.isFile()) return unavailable();
    // The stream owns its file handle until EOF or cancellation.
    const stream = request.method === "HEAD" ? null : handle.createReadStream();
    if (stream) handle = undefined;
    return new Response(stream ? Readable.toWeb(stream) as ReadableStream<Uint8Array> : null, {
      headers: {
        ...headers,
        "Content-Type": "image/jpeg",
        "Content-Disposition": `attachment; filename="${title}-${frame}.jpg"`,
        "Content-Length": String(info.size),
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("Download failed", error);
    return unavailable();
  } finally {
    await handle?.close();
  }
}

export const HEAD = GET;
