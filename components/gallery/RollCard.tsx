import Link from "next/link";
import Image from "next/image";
import { Pin } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { FilmMeta, type FilmMetaFields } from "./FilmMeta";

export interface RollCardData extends FilmMetaFields {
  id: string;
  slug: string | null;
  title: string;
  description?: string | null;
  coverImage?: string | null;
  dateDeveloped?: Date | null;
  photos: { url: string; thumbUrl?: string | null; blurDataUrl?: string | null }[];
  _count: { photos: number };
}

/**
 * A roll on a public profile.
 *
 * The film-strip motif survives as the *container* — a sprocketed edge around
 * the card — while the cover itself renders untouched. That's the rule the
 * gallery family enforces: decoration frames the work, it never sits on top
 * of it. The old card applied `opacity-80 mix-blend-screen` directly to the
 * cover, so the photograph was dimmed and desaturated until hover.
 */
export function RollCard({
  roll,
  username,
  pinned = false,
  priority = false,
}: {
  roll: RollCardData;
  username: string;
  pinned?: boolean;
  priority?: boolean;
}) {
  const cover = roll.coverImage || (roll.photos[0] ? imageSrc(roll.photos[0], "thumb") : null);
  const countLabel = roll.isDigital ? "photo" : "frame";
  const dateLabel = roll.isDigital ? "Exported" : "Developed";
  const blur = roll.coverImage ? undefined : roll.photos[0]?.blurDataUrl ?? undefined;

  return (
    <Link
      href={`/u/${username}/${roll.slug || roll.id}`}
      className={cn(
        "group relative block overflow-hidden rounded-sm",
        "bg-[#110e0c] ring-1 ring-white/[0.06]",
        "shadow-[0_16px_40px_-20px_rgba(0,0,0,0.9)]",
        "transition-all duration-(--dur-base)",
        "hover:ring-white/[0.14] hover:shadow-[0_20px_50px_-18px_rgba(0,0,0,0.95)]",
        pinned && "ring-pin/25 hover:ring-pin/40"
      )}
    >
      <div className="sprocket-edge pointer-events-none absolute inset-x-0 top-0 h-5" aria-hidden />
      <div className="sprocket-edge pointer-events-none absolute inset-x-0 bottom-0 h-5" aria-hidden />

      {/* A small pin mark, not a labelled badge: the section these cards sit
          under is already titled "Pinned", and repeating the word on every
          card says the same thing twice. */}
      {pinned && (
        <div className="absolute right-3 top-7 z-20">
          <Pin className="h-3.5 w-3.5 fill-pin/25 text-pin/80" />
        </div>
      )}

      <div className="flex items-center gap-4 px-4 py-7 sm:gap-6 sm:px-5">
        <div className="relative aspect-[3/2] w-24 shrink-0 overflow-hidden rounded-[2px] bg-black ring-1 ring-white/10 sm:w-36">
          {cover ? (
            <Image
              src={cover}
              alt=""
              fill
              sizes="(max-width: 640px) 96px, 144px"
              priority={priority}
              className="object-cover transition-transform duration-(--dur-slower) ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
              {...(blur ? { placeholder: "blur" as const, blurDataURL: blur } : {})}
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-white/25 sm:text-[10px]">
                Unexposed
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-semibold tracking-tight text-text sm:text-xl">
            {roll.title}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-text-faint sm:text-[11px]">
            <span>{roll._count.photos} {countLabel}{roll._count.photos !== 1 && "s"}</span>
            {roll.dateDeveloped && (
              <time dateTime={roll.dateDeveloped.toISOString().slice(0, 10)} title={dateLabel}>
                <span className="sr-only">{dateLabel} </span>
                {roll.dateDeveloped.toLocaleDateString("en-US", {
                  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
                })}
              </time>
            )}
          </p>
          <FilmMeta roll={roll.isDigital ? { isDigital: true } : roll} className="mt-2.5" limit={2} />
        </div>

        <span
          aria-hidden
          className="hidden shrink-0 pr-2 font-mono text-[11px] tracking-[0.12em] text-text-faint opacity-0 transition-all duration-(--dur-base) group-hover:translate-x-0 group-hover:opacity-100 sm:block sm:-translate-x-2"
        >
          VIEW →
        </span>
      </div>
    </Link>
  );
}
