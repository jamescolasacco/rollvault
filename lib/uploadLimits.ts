/** These limits are shared by the editor and the server. Keep this module browser-safe. */
export const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024;
export const MAX_STAGED_PHOTOS = 1000;
export const MAX_BULK_DELETE = 200;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/tiff",
  "image/avif",
]);

export function validateUploadFile(file: File): string | null {
  if (!file || !ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return "Unsupported file type. Try a JPEG, PNG, TIFF or WebP.";
  }
  if (!file.size) return "This file is empty.";
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `File must be ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB or less.`;
  }
  return null;
}
