import type { ReactNode } from "react";
import { brandAssets } from "@/lib/brandAssets";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/cn";

/** Keep the home target independent of the controls each route provides. */
export function SiteHeader({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <header className={cn("shrink-0 border-b border-line pt-[env(safe-area-inset-top)]", className)}>
      <div className="site-header-row flex h-16 items-center gap-2 md:gap-4">
        <Link href="/" aria-label="RollVault home" className="flex min-h-11 shrink-0 items-center rounded-sm">
          <Image priority unoptimized src={brandAssets.wordmark} alt="" width={116} height={24} className="h-6 w-[7.25rem]" />
        </Link>
        {children}
      </div>
    </header>
  );
}
