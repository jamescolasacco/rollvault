import { NextResponse } from "next/server";
import { MAX_FILE_SIZE_BYTES } from "./uploadLimits";

// One file, plus room for the multipart headers and form fields. The file
// itself still has to pass validateUploadFile after parsing.
const FORM_OVERHEAD = 64 * 1024;

/** Bound the bytes buffered by formData(), even for chunked requests. */
export async function readUploadForm(req: Request, maxFileBytes = MAX_FILE_SIZE_BYTES) {
  const maxBodyBytes = maxFileBytes + FORM_OVERHEAD;
  const tooLarge = () => NextResponse.json({ error: `File must be ${maxFileBytes / (1024 * 1024)}MB or less.` }, { status: 413 });
  const invalid = () => NextResponse.json({ error: "Invalid upload." }, { status: 400 });
  if (Number(req.headers.get("content-length")) > maxBodyBytes) return tooLarge();
  if (!req.body) return invalid();

  let bytes = 0;
  // Reject the parser without cancelling the upstream multipart encoder.
  // Node can otherwise try to close the already-cancelled stream a second time.
  const bounded = req.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > maxBodyBytes) controller.error(new Error("Upload too large"));
      else controller.enqueue(chunk);
    },
  }), { preventCancel: true });

  try {
    return await new Response(bounded, { headers: req.headers }).formData();
  } catch {
    return bytes > maxBodyBytes ? tooLarge() : invalid();
  }
}

export function imageReadError(file: File) {
  const error = ["image/heic", "image/heif"].includes(file.type)
    ? "This HEIC or HEIF image couldn't be decoded. Export it as a JPEG and try again."
    : "That file couldn't be read as an image.";
  return NextResponse.json({ error }, { status: 400 });
}
