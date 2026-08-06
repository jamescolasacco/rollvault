/**
 * Client-safe image helpers.
 *
 * Kept separate from lib/images.ts, which imports `sharp`. Client components
 * need to choose a derivative URL, and importing that from the sharp module
 * pulled a native Node binding into the browser bundle.
 */

export interface ImageSource {
  url: string;
  displayUrl?: string | null;
  thumbUrl?: string | null;
}

/**
 * Pick the best available derivative, degrading gracefully for legacy rows
 * uploaded before derivatives existed.
 */
export function imageSrc(
  photo: ImageSource,
  role: "thumb" | "display" | "full"
): string {
  if (role === "thumb") return photo.thumbUrl || photo.displayUrl || photo.url;
  if (role === "display") return photo.displayUrl || photo.url;
  return photo.url;
}
