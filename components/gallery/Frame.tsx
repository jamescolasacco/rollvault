import Image from "next/image";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { aspectOf, type GalleryPhoto } from "./types";

/**
 * A single photograph.
 *
 * Renders at full fidelity — no opacity, no mix-blend-screen. The previous
 * cards applied `opacity-70 mix-blend-screen` against black, which washed
 * every photo out until hover; on a portfolio, dimming the work by default
 * is backwards.
 *
 * `sizes` is set by the caller because only the caller knows the layout, and
 * getting it wrong is the difference between fetching a 400px file and a
 * 2400px one.
 */
export function Frame({
  photo,
  role = "display",
  sizes,
  className,
  imageClassName,
  priority = false,
  alt,
}: {
  photo: GalleryPhoto;
  role?: "thumb" | "display" | "full";
  sizes: string;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
  alt?: string;
}) {
  const src = imageSrc(photo, role);
  const ratio = aspectOf(photo);

  return (
    <div
      className={cn("relative overflow-hidden bg-surface-inset", className)}
      style={{ aspectRatio: String(ratio) }}
    >
      <Image
        src={src}
        alt={alt ?? photo.caption ?? ""}
        fill
        sizes={sizes}
        priority={priority}
        loading={priority ? undefined : "lazy"}
        className={cn("object-cover", imageClassName)}
        {...(photo.blurDataUrl
          ? { placeholder: "blur" as const, blurDataURL: photo.blurDataUrl }
          : {})}
      />
    </div>
  );
}
