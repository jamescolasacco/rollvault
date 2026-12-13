import Link from "next/link";
import Image from "next/image";
import { EyeOff, FolderHeart, Pin } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { FilmMeta, type FilmMetaFields } from "@/components/gallery/FilmMeta";

export interface VaultRoll extends FilmMetaFields {
  id: string;
  title: string;
  description?: string | null;
  coverImage?: string | null;
  pinOrder?: number | null;
  showOnProfile?: boolean;
  /** At most one unlisted archive, selected by vault queries. */
  archives?: { id: string }[];
  photos: { url: string; thumbUrl?: string | null; blurDataUrl?: string | null }[];
  _count: { photos: number };
}

/**
 * Roll card for vault surfaces.
 *
 * Workshop side, so it keeps the card chrome — but the cover still renders at
 * full fidelity. The blend mode and 70% opacity that used to dim it were never
 * about the surface; they were dimming the photograph, which is wrong
 * everywhere.
 */
export function VaultRollCard({
  roll,
  priority = false,
}: {
  roll: VaultRoll;
  priority?: boolean;
}) {
  const cover =
    roll.coverImage || (roll.photos[0] ? imageSrc(roll.photos[0], "thumb") : null);
  const blur = roll.coverImage ? undefined : roll.photos[0]?.blurDataUrl ?? undefined;
  const unlisted = roll.showOnProfile === false || Boolean(roll.archives?.length);
  const pinned = !unlisted && roll.pinOrder != null;

  return (
    <Link
      href={`/vault/rolls/${roll.id}`}
      className={cn(
        "group relative flex items-center gap-3 overflow-hidden rounded-xl border p-3 sm:gap-4 sm:p-3.5",
        "transition-colors duration-(--dur-base)",
        // A pinned roll gets a marked border, not a wash of colour — a tinted
        // fill made the card compete with the cover sitting inside it.
        pinned
          ? "border-pin/35 bg-surface-raised hover:border-pin/55"
          : "border-line bg-surface-raised hover:border-line-strong"
      )}
    >
      <div className="relative aspect-[3/2] w-20 shrink-0 sm:w-24 overflow-hidden rounded-lg bg-surface-inset ring-1 ring-line">
        {cover ? (
          <Image
            src={cover}
            alt=""
            fill
            sizes="96px"
            priority={priority}
            className="object-cover transition-transform duration-(--dur-slower) ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
            {...(blur ? { placeholder: "blur" as const, blurDataURL: blur } : {})}
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-text-faint">
              Empty
            </span>
          </div>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-semibold tracking-tight text-text">
            {roll.title}
          </h3>
          {pinned && (
            <Pin className="h-3 w-3 shrink-0 fill-pin/25 text-pin" aria-label="Pinned" />
          )}
          {unlisted && (
            <EyeOff
              className="h-3 w-3 shrink-0 text-text-faint"
              aria-label="Hidden from public profile"
            />
          )}
        </div>

        <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-text-faint">
          {roll._count.photos} {roll._count.photos === 1 ? "frame" : "frames"}
        </p>

        {roll.isDigital || roll.filmStock || roll.filmFormat || roll.frameSize || roll.camera || roll.lens || roll.iso || roll.lab ? (
          <FilmMeta roll={roll} className="mt-2" limit={2} />
        ) : roll.description ? (
          <p className="mt-1.5 line-clamp-1 text-sm text-text-subtle">
            {roll.description}
          </p>
        ) : null}
      </div>
    </Link>
  );
}

export interface VaultArchive {
  id: string;
  title: string;
  description?: string | null;
  showOnProfile?: boolean;
  rolls: { id: string }[];
}

export function VaultArchiveCard({ archive }: { archive: VaultArchive }) {
  return (
    <Link
      href={`/vault/archives/${archive.id}`}
      className={cn(
        "group relative flex min-h-[9.5rem] flex-col justify-between overflow-hidden rounded-xl",
        "border border-line bg-surface-raised p-5",
        "transition-colors duration-(--dur-base) hover:border-line-strong"
      )}
    >
      <div>
        <div className="mb-2 flex items-center gap-2.5">
          <FolderHeart className="h-4 w-4 shrink-0 text-accent" />
          <h3 className="truncate font-semibold tracking-tight text-text">
            {archive.title}
          </h3>
          {archive.showOnProfile === false && (
            <EyeOff
              className="h-3 w-3 shrink-0 text-text-faint"
              aria-label="Hidden from public profile"
            />
          )}
        </div>
        <p className="line-clamp-2 [overflow-wrap:anywhere] text-sm text-text-subtle">
          {archive.description || "No description."}
        </p>
      </div>

      <div className="mt-4 border-t border-line pt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-text-faint">
        {archive.rolls.length} {archive.rolls.length === 1 ? "roll" : "rolls"}
      </div>
    </Link>
  );
}
