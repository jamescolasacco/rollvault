import { NextResponse } from "next/server";
import { readFile, realpath, stat } from "fs/promises";
import { extname, join, sep } from "path";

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
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;

  if (!segments?.length || segments.some((s) => !s || s === "." || s === ".." || /[/\\]/.test(s))) {
    return new NextResponse("Not found", { status: 404 });
  }

  const requested = join(UPLOADS_ROOT, ...segments);
  const ext = extname(requested).slice(1).toLowerCase();
  if (!Object.hasOwn(CONTENT_TYPES, ext)) {
    return new NextResponse("Not found", { status: 404 });
  }

  try {
    // Support a symlinked uploads directory while keeping nested symlinks
    // from resolving outside it.
    const [root, path] = await Promise.all([realpath(UPLOADS_ROOT), realpath(requested)]);
    if (!path.startsWith(root + sep)) return new NextResponse("Not found", { status: 404 });
    const info = await stat(path);
    if (!info.isFile()) {
      return new NextResponse("Not found", { status: 404 });
    }

    const file = request.method === "HEAD" ? null : new Uint8Array(await readFile(path));
    return new NextResponse(file, {
      headers: {
        "Content-Type": CONTENT_TYPES[ext],
        "Content-Length": String(file?.byteLength ?? info.size),
        // Filenames are UUID-based and content never changes in place, so
        // these are safe to cache permanently.
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
