import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/cn";
import { ShareButton } from "@/components/ShareButton";

/**
 * Chrome for gallery routes. Deliberately thin: on these pages the
 * photographs are the content, so the header carries a way back, a way to
 * share, and nothing else.
 */
export function GalleryHeader({
  back,
  className,
}: {
  back?: { href: string; label: string };
  className?: string;
}) {
  return (
    <header
      className={cn(
        "relative z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-4 sm:h-16 sm:gap-4 sm:px-6",
        className
      )}
    >
      <div className="flex min-w-0 flex-1 items-center">
        {back ? (
          <Link
            href={back.href}
            className="inline-flex min-h-11 min-w-0 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-text-faint transition-colors hover:text-text"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{back.label}</span>
          </Link>
        ) : (
          <Link href="/" aria-label="RollVault home">
            <Image
              src="/logo.png"
              alt="RollVault"
              width={112}
              height={28}
              priority
              className="h-6 w-auto opacity-80 transition-opacity hover:opacity-100"
            />
          </Link>
        )}
      </div>

      {back && (
        <Link
          href="/"
          aria-label="RollVault home"
          className="flex min-h-11 shrink-0 items-center"
        >
          <Image
            src="/logo.png"
            alt="RollVault"
            width={96}
            height={24}
            className="h-4 w-auto max-w-[25vw] object-contain opacity-55 transition-opacity hover:opacity-90 sm:h-5"
          />
        </Link>
      )}

      <div className="flex flex-1 justify-end">
        <ShareButton />
      </div>
    </header>
  );
}
