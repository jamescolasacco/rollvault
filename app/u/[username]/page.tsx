import { ROLL_CARD_SELECT } from "@/lib/rollCardSelect";
import { PUBLIC_ROLL_FILTER } from "@/lib/rollPins";
import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowUpRight, Film, Pin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { PROFILE_PLATFORMS, profileLinkHref, readProfileLinks } from "@/lib/profileLinks";
import { GalleryHeader } from "@/components/gallery/GalleryHeader";
import { RollCard } from "@/components/gallery/RollCard";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";

const getProfile = cache(async (username: string) => {
  return prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      bio: true,
      profileLinks: true,
      tier: true,
      avatar: true,
      archives: {
        where: { showOnProfile: true },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          rolls: {
            where: { ...PUBLIC_ROLL_FILTER, user: { username } },
            orderBy: { createdAt: "desc" },
            select: ROLL_CARD_SELECT,
          },
        },
      },
      rolls: {
        where: {
          ...PUBLIC_ROLL_FILTER,
          OR: [{ pinOrder: { not: null } }, { archives: { none: {} } }],
        },
        orderBy: { createdAt: "desc" },
        select: ROLL_CARD_SELECT,
      },
    },
  });
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const user = await getProfile(username);

  if (!user) return { title: "Photographer not found" };

  const description = user.bio || `Photography by @${user.username}.`;

  return {
    title: `@${user.username}`,
    description,
    openGraph: {
      title: `@${user.username}`,
      description,
      type: "profile",
      ...(user.avatar && !user.avatar.startsWith("data:") && { images: [{ url: user.avatar }] }),
    },
    twitter: {
      card: "summary",
      title: `@${user.username}`,
      description,
    },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const user = await getProfile(username);

  if (!user) notFound();

  const links = readProfileLinks(user.profileLinks, user.tier);
  const pinnedRolls = user.rolls
    .filter((roll) => roll.pinOrder !== null)
    .sort((a, b) => Number(a.pinOrder) - Number(b.pinOrder));
  const standaloneRolls = user.rolls.filter((roll) => roll.pinOrder === null);
  // Pinned cards appear once, but still count toward their archives. Keep
  // the archive link available even if every member is pinned.
  const visibleArchives = user.archives.filter((archive) => archive.rolls.length);
  const hasContent = user.rolls.length > 0 || visibleArchives.length > 0;

  return (
    <div data-surface="gallery" className="min-h-dvh bg-surface text-text">
      <GalleryHeader />

      <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-12 sm:px-6 sm:pt-20">
        <Reveal className="flex flex-col items-center text-center">
          <div className="relative h-24 w-24 overflow-hidden rounded-full bg-surface-raised ring-1 ring-line">
            {user.avatar ? (
              <Image
                src={user.avatar}
                alt={`@${user.username}`}
                fill
                sizes="96px"
                priority
                unoptimized={user.avatar.startsWith("data:")}
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <Film className="h-7 w-7 text-text-faint" />
              </div>
            )}
          </div>

          <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
            @{user.username}
          </h1>

          <p className="mt-3 max-w-full whitespace-pre-line [overflow-wrap:anywhere] sm:max-w-md text-pretty text-[15px] leading-relaxed text-text-muted">
            {user.bio || (
              <span className="font-serif italic text-text-faint">
                Photographer
              </span>
            )}
          </p>
          {links.length > 0 && (
            <nav aria-label="Profile links" className="mt-4 flex max-w-full flex-wrap justify-center gap-2">
              {links.map((link) => {
                const href = profileLinkHref(link);
                const website = link.platform === "website" ? new URL(href) : null;
                const label = website?.hostname.replace(/^www\./, "") ??
                  PROFILE_PLATFORMS.find(({ id }) => id === link.platform)?.label;
                const repeated = links.some((other) => other !== link && other.platform === link.platform &&
                  (!website || new URL(profileLinkHref(other)).hostname === website.hostname));
                return (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer nofollow ugc"
                    title={href}
                    aria-label={website ? href : `${label} · ${link.value}`}
                    className="inline-flex min-h-10 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-line bg-surface-raised px-3.5 py-2 text-[13px] text-text-muted transition-colors hover:border-line-strong hover:text-text focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    <span className="truncate">
                      {label}{repeated && (website ? website.pathname : ` · ${link.value}`)}
                    </span>
                    <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
                  </a>
                );
              })}
            </nav>
          )}
        </Reveal>

        <div className="mt-14 space-y-14 sm:mt-16 sm:space-y-16">
          {!hasContent ? (
            <Reveal delay={0.1}>
              <EmptyState
                icon={Film}
                title="No rolls yet"
                description="When this photographer publishes a roll, it will appear here."
              />
            </Reveal>
          ) : (
            <>
              {pinnedRolls.length > 0 && (
                <section className="space-y-4">
                  <Reveal delay={0.05}>
                    <div className="flex items-center justify-center gap-2 pb-2">
                      <Pin className="h-3 w-3 fill-pin/25 text-pin" />
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-pin/80">
                        Pinned
                      </span>
                    </div>
                  </Reveal>
                  {pinnedRolls.map((roll, i) => (
                    <Reveal key={roll.id} index={i} delay={0.08}>
                      <RollCard
                        roll={roll}
                        username={user.username}
                        pinned
                        priority={i === 0}
                      />
                    </Reveal>
                  ))}
                </section>
              )}

              {standaloneRolls.length > 0 && (
                <section className="space-y-4">
                  {standaloneRolls.map((roll, i) => (
                    <Reveal key={roll.id} index={i} delay={0.1}>
                      <RollCard
                        roll={roll}
                        username={user.username}
                        priority={pinnedRolls.length === 0 && i === 0}
                      />
                    </Reveal>
                  ))}
                </section>
              )}

              {visibleArchives.map((archive, archiveIndex) => (
                <section key={archive.id} className="space-y-4">
                  <Reveal index={archiveIndex} delay={0.12}>
                    <Link
                      href={`/u/${user.username}/a/${archive.id}`}
                      className="group flex items-end justify-between gap-4 border-b border-line pb-4"
                    >
                      <div className="min-w-0">
                        <h2 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
                          {archive.title}
                        </h2>
                        {archive.description && (
                          <p className="mt-1 truncate text-sm text-text-muted">
                            {archive.description}
                          </p>
                        )}
                      </div>
                      <span className="flex shrink-0 items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-text-faint transition-colors group-hover:text-text">
                        {archive.rolls.length}{" "}
                        {archive.rolls.length === 1 ? "roll" : "rolls"}
                        <ArrowUpRight className="h-3 w-3" />
                      </span>
                    </Link>
                  </Reveal>

                  <div className="space-y-4 border-l border-line pl-4 sm:pl-6">
                    {archive.rolls.every((roll) => roll.pinOrder !== null) && (
                      <p className="text-sm text-text-muted">
                        {archive.rolls.length === 1 ? "This roll is pinned above." : "All rolls are pinned above."}
                      </p>
                    )}
                    {archive.rolls.filter((roll) => roll.pinOrder === null).map((roll, i) => (
                      <Reveal key={roll.id} index={i} delay={0.14}>
                        <RollCard
                          roll={roll}
                          username={user.username}
                        />
                      </Reveal>
                    ))}
                  </div>
                </section>
              ))}
            </>
          )}
        </div>

        <footer className="pt-20 text-center">
          <Link
            href="/"
            className="font-serif text-sm italic text-text-faint transition-colors hover:text-text-muted"
          >
            Powered by RollVault
          </Link>
        </footer>
      </main>
    </div>
  );
}
