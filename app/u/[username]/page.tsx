import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowUpRight, Film, Pin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { GalleryHeader } from "@/components/gallery/GalleryHeader";
import { RollCard, type RollCardData } from "@/components/gallery/RollCard";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";

const ROLL_CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  coverImage: true,
  filmStock: true,
  camera: true,
  lens: true,
  iso: true,
  lab: true,
  _count: { select: { photos: true } },
  photos: {
    take: 1,
    orderBy: { orderIndex: "asc" as const },
    select: { url: true, thumbUrl: true, blurDataUrl: true },
  },
} as const;

async function getProfile(username: string) {
  return prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      bio: true,
      avatar: true,
      archives: {
        where: { showOnProfile: true },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          rolls: {
            where: { showOnProfile: true, pinOrder: null, archives: { none: { showOnProfile: false } } },
            orderBy: { createdAt: "desc" },
            select: ROLL_CARD_SELECT,
          },
        },
      },
      rolls: {
        where: { archives: { none: {} }, showOnProfile: true, pinOrder: null },
        orderBy: { createdAt: "desc" },
        select: ROLL_CARD_SELECT,
      },
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const user = await prisma.user.findUnique({
    where: { username },
    select: { username: true, bio: true, avatar: true },
  });

  if (!user) return { title: "Photographer not found" };

  const description = user.bio || `Film photography by @${user.username}.`;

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

  const pinnedRolls = await prisma.roll.findMany({
    where: { userId: user.id, showOnProfile: true, pinOrder: { not: null }, archives: { none: { showOnProfile: false } } },
    orderBy: { pinOrder: "asc" },
    select: ROLL_CARD_SELECT,
  });

  const visibleArchives = user.archives.filter((a) => a.rolls.length > 0);
  const hasContent =
    pinnedRolls.length > 0 || user.rolls.length > 0 || visibleArchives.length > 0;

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

          <p className="mt-3 max-w-md text-pretty text-[15px] leading-relaxed text-text-muted">
            {user.bio || (
              <span className="font-serif italic text-text-faint">
                Analog photographer
              </span>
            )}
          </p>
        </Reveal>

        <div className="mt-14 space-y-14 sm:mt-16 sm:space-y-16">
          {!hasContent ? (
            <Reveal delay={0.1}>
              <EmptyState
                icon={Film}
                title="No rolls developed yet"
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
                        roll={roll as RollCardData}
                        username={user.username}
                        pinned
                        priority={i === 0}
                      />
                    </Reveal>
                  ))}
                </section>
              )}

              {user.rolls.length > 0 && (
                <section className="space-y-4">
                  {user.rolls.map((roll, i) => (
                    <Reveal key={roll.id} index={i} delay={0.1}>
                      <RollCard
                        roll={roll as RollCardData}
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
                    {archive.rolls.map((roll, i) => (
                      <Reveal key={roll.id} index={i} delay={0.14}>
                        <RollCard
                          roll={roll as RollCardData}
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
