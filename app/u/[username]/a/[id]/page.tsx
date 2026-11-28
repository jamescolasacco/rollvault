import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { GalleryHeader } from "@/components/gallery/GalleryHeader";
import { RollCard, type RollCardData } from "@/components/gallery/RollCard";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";
import { FolderHeart } from "lucide-react";

/**
 * Public archive.
 *
 * This route did not exist. The archive Share control in the vault has always
 * pointed at /u/<username>/<archiveId>, which fell through to the roll route
 * and rendered "Roll not found" — so every shared archive link was broken.
 *
 * Archives with showOnProfile=false are reachable here by direct link but are
 * not listed on the profile, matching the contract the editor states.
 */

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

async function getArchive(username: string, id: string) {
  return prisma.archive.findFirst({
    where: { id, user: { username } },
    select: {
      id: true,
      title: true,
      description: true,
      showOnProfile: true,
      user: { select: { username: true } },
      rolls: {
        where: { showOnProfile: true },
        orderBy: { createdAt: "desc" },
        select: ROLL_CARD_SELECT,
      },
    },
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; id: string }>;
}): Promise<Metadata> {
  const { username, id } = await params;
  const archive = await getArchive(username, id);

  if (!archive) return { title: "Archive not found" };

  const description =
    archive.description ||
    `${archive.rolls.length} rolls by @${username} on RollVault.`;

  return {
    title: `${archive.title} · @${username}`,
    description,
    ...(!archive.showOnProfile && { robots: { index: false, follow: false } }),
    openGraph: { title: archive.title, description, type: "website" },
    twitter: { card: "summary", title: archive.title, description },
  };
}

export default async function PublicArchivePage({
  params,
}: {
  params: Promise<{ username: string; id: string }>;
}) {
  const { username, id } = await params;
  const archive = await getArchive(username, id);

  if (!archive) notFound();

  const frameCount = archive.rolls.reduce(
    (total, roll) => total + roll._count.photos,
    0
  );

  return (
    <div data-surface="gallery" className="min-h-dvh bg-surface text-text">
      <GalleryHeader back={{ href: `/u/${username}`, label: `@${username}` }} />

      <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        <Reveal className="border-b border-line pb-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-raised ring-1 ring-line">
            <FolderHeart className="h-5 w-5 text-text-muted" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
            {archive.title}
          </h1>
          {archive.description && (
            <p className="mx-auto mt-3 max-w-md text-pretty text-[15px] leading-relaxed text-text-muted">
              {archive.description}
            </p>
          )}
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-text-faint sm:text-[11px]">
            {archive.rolls.length} {archive.rolls.length === 1 ? "roll" : "rolls"}
            {frameCount > 0 && ` · ${frameCount} frames`}
          </p>
        </Reveal>

        <div className="mt-10 space-y-4">
          {archive.rolls.length === 0 ? (
            <Reveal delay={0.08}>
              <EmptyState
                icon={FolderHeart}
                title="Nothing published here yet"
                description="This archive has no publicly visible rolls."
              />
            </Reveal>
          ) : (
            archive.rolls.map((roll, i) => (
              <Reveal key={roll.id} index={i} delay={0.06}>
                <RollCard
                  roll={roll as RollCardData}
                  username={username}
                  priority={i === 0}
                />
              </Reveal>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
