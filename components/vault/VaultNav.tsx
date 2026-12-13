"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { FolderHeart, Film, LayoutGrid, Search, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { softSpring } from "@/lib/motion";
import { LogoutButton } from "./LogoutButton";

/**
 * Vault navigation.
 *
 * The header previously linked only to /vault and the profile, so reaching
 * Rolls or Archives meant going back to the dashboard and clicking through a
 * "View all" button. These are now first-class destinations.
 *
 * Horizontal rather than a sidebar: the vault's content is photo grids and
 * film strips, and a 240px rail would cost that width on every page.
 */

const ITEMS = [
  { href: "/vault", label: "Dashboard", icon: LayoutGrid, exact: true },
  { href: "/vault/rolls", label: "Rolls", icon: Film },
  { href: "/vault/archives", label: "Archives", icon: FolderHeart },
  { href: "/vault/profile", label: "Profile", icon: User },
];

function useActiveHref() {
  const pathname = usePathname();
  return React.useMemo(() => {
    // Longest matching prefix wins, so /vault/rolls/123 highlights Rolls
    // rather than Dashboard.
    const match = ITEMS.filter((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href)
    ).sort((a, b) => b.href.length - a.href.length)[0];
    return match?.href ?? null;
  }, [pathname]);
}

export function VaultNav({
  username,
  onOpenPalette,
}: {
  username: string;
  onOpenPalette: () => void;
}) {
  const activeHref = useActiveHref();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 sm:px-5 md:gap-4 md:px-6">
          <Link href="/" aria-label="RollVault home" className="shrink-0">
            <Image
              src="/logo.png"
              alt="RollVault"
              width={128}
              height={32}
              priority
              className="h-6 w-auto sm:h-5 md:h-6 opacity-85 transition-opacity hover:opacity-100"
            />
          </Link>

          <div className="mx-1 hidden h-4 w-px bg-line md:block" />

          {/* Desktop destinations */}
          <nav aria-label="Vault sections" className="hidden flex-1 items-center gap-1 sm:flex">
            {ITEMS.map((item) => {
              const active = activeHref === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative rounded-md px-2 md:px-3 py-2 text-sm transition-colors duration-(--dur-fast)",
                    active ? "text-text" : "text-text-subtle hover:text-text"
                  )}
                >
                  {active && (
                    // One indicator shared across items via layoutId, so it
                    // slides between destinations instead of cross-fading.
                    <motion.span
                      layoutId="vault-nav-indicator"
                      transition={softSpring}
                      className="absolute inset-0 rounded-md bg-surface-hover"
                    />
                  )}
                  <span className="relative">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex flex-1 items-center justify-end gap-1 sm:flex-none">
            <button
              type="button"
              onClick={onOpenPalette}
              aria-label="Search your vault"
              aria-keyshortcuts="Meta+k Control+k"
              className={cn(
                "inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-md border border-line px-2.5 sm:h-8",
                "text-text-faint transition-colors hover:border-line-strong hover:text-text-muted"
              )}
            >
              <Search className="h-4 w-4" />
              <span className="hidden font-mono text-[11px] tracking-[0.1em] lg:inline">
                ⌘K
              </span>
            </button>

            <Link
              href={`/u/${username}`}
              target="_blank"
              className="hidden max-w-32 truncate rounded-md px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-text-faint transition-colors hover:text-text min-[860px]:inline-block lg:max-w-44"
            >
              @{username}
            </Link>

            <LogoutButton />
          </div>
        </div>
      </header>

      {/* Mobile tab bar. Bottom-anchored for thumb reach, and it keeps the
          destinations visible rather than hiding them behind a hamburger. */}
      <nav
        aria-label="Vault sections"
        className="safe-sides fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md sm:hidden"
      >
        <div className="flex items-stretch">
          {ITEMS.map((item) => {
            const active = activeHref === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-1 flex-col items-center gap-1 py-2.5 transition-colors",
                  active ? "text-text" : "text-text-faint"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="vault-tabbar-indicator"
                    transition={softSpring}
                    className="absolute inset-x-3 top-0 h-px bg-accent"
                  />
                )}
                <Icon className="h-4 w-4" />
                <span className="text-[10px] tracking-wide">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
