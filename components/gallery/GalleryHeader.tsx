import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ShareButton } from "@/components/ShareButton";

export function GalleryHeader({ back }: { back?: { href: string; label: string } }) {
  return (
    <SiteHeader className="relative z-30">
      {back && (
        <Link
          href={back.href}
          className="inline-flex min-h-11 min-w-0 items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-text-faint transition-colors hover:text-text sm:gap-2"
        >
          <ArrowLeft aria-hidden className="size-3.5 shrink-0" />
          <span className="truncate">{back.label}</span>
        </Link>
      )}
      <ShareButton className="ml-auto shrink-0" compact={!!back} />
    </SiteHeader>
  );
}
