import type { CapturePatch } from "@/lib/photoCapture";

export interface GalleryPhoto extends CapturePatch {
  id: string;
  url: string;
  displayUrl?: string | null;
  thumbUrl?: string | null;
  /** Set only when this frame has a download permitted by the roll owner. */
  downloadUrl?: string | null;
  width?: number | null;
  height?: number | null;
  blurDataUrl?: string | null;
  caption?: string | null;
}

/**
 * Fallback ratio for legacy rows that predate dimension capture. 3:2 is the
 * 35mm frame, so it is the least wrong guess for this app specifically.
 */
export const DEFAULT_ASPECT = 3 / 2;

export function aspectOf(photo: GalleryPhoto): number {
  if (photo.width && photo.height && photo.height > 0) {
    return photo.width / photo.height;
  }
  return DEFAULT_ASPECT;
}
