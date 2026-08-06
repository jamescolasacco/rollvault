import { NextResponse } from "next/server";
import { readFile, stat } from "fs/promises";
import { join, normalize, sep } from "path";

/**
 * Serves runtime uploads.
 *
 * Next.js snapshots `public/` at build time, so files written after a build
 * are invisible to the static handler. This route backs them.
 *
 * It is a catch-all rather than a single segment because custom roll covers
 * are written to /uploads/covers/<file>. The previous single-segment route
 * could not match that path at all, which meant every custom cover 404'd in
 * production while appearing to work in dev.
 */

const UPLOADS_ROOT = join(process.cwd(), "public", "uploads");

const CONTENT_TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  avif: "image/avif",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;

  if (!segments?.length) {
    return new NextResponse("Not found", { status: 404 });
  }

  // Resolve, then verify the result is still inside the uploads root. Segments
  // arrive URL-decoded, so "..", encoded or not, has to be rejected here
  // rather than trusted to the router.
  const requested = normalize(join(UPLOADS_ROOT, ...segments));
  if (
    requested !== UPLOADS_ROOT &&
    !requested.startsWith(UPLOADS_ROOT + sep)
  ) {
    return new NextResponse("Not found", { status: 404 });
  }

  const ext = requested.split(".").pop()?.toLowerCase() ?? "";
  const contentType = CONTENT_TYPES[ext];
  if (!contentType) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    const info = await stat(requested);
    if (!info.isFile()) {
      return new NextResponse("Not found", { status: 404 });
    }

    const file = await readFile(requested);
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(info.size),
        // Filenames are UUID-based and content never changes in place, so
        // these are safe to cache permanently.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
