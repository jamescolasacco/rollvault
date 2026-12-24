import { orderProfileRolls } from "@/lib/profileRollOrder";
import { ROLL_CARD_SELECT } from "@/lib/rollCardSelect";
import { PUBLIC_ROLL_FILTER } from "@/lib/rollPins";
import { cache } from "react";
import type { Metadata } from "next";
import { missingPublicPage } from "@/lib/publicPath";
import { prisma } from "@/lib/prisma";
import { GalleryHeader } from "@/components/gallery/GalleryHeader";
import { RollCard } from "@/components/gallery/RollCard";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";
import { FolderHeart } from "lucide-react";

// Direct links to an unlisted archive still work. A listed archive must
// never surface a roll hidden by another archive.
const getArchive = cache(async (username: string, id: string) => {
  return prisma.archive.findFirst({
    where: { id, user: { username } },
    select: {
      id: true,
      title: true,
      description: true,
      showOnProfile: true,
      user: { select: { profileRollOrder: true } },
      rolls: {
        where: {
          user: { username },
          showOnProfile: true,
          OR: [
            PUBLIC_ROLL_FILTER,
            { archives: { some: { id, showOnProfile: false } } },
          ],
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
  params: Promise<{ username: string; id: string }>;
}): Promise<Metadata> {
  const { username, id } = await params;
  const archive = await getArchive(username, id);

  if (!archive) return { title: "Archive not found" };

  const description =
    archive.description ||
    `${archive.rolls.length} ${archive.rolls.length === 1 ? "roll" : "rolls"} by @${username} on RollVault.`;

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

  if (!archive) missingPublicPage(username, `/a/${encodeURIComponent(id)}`);

  const frameCount = archive.rolls.reduce(
    (total, roll) => total + roll._count.photos,
    0
  );

  return (
    <div data-surface="gallery" className="min-h-dvh bg-surface text-text">
      <GalleryHeader back={{ href: `/u/${username}`, label: `@${username}` }} />

      <main className="mx-auto w-full max-w-2xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
        <Reveal className="border-b border-line pb-8 text-center [overflow-wrap:anywhere]">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-surface-raised ring-1 ring-line">
            <FolderHeart className="h-5 w-5 text-text-muted" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight sm:text-3xl">
            {archive.title}
          </h1>
          {archive.description && (
            <p className="mx-auto mt-3 max-w-md whitespace-pre-line text-pretty text-[15px] leading-relaxed text-text-muted">
              {archive.description}
            </p>
          )}
          <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.16em] text-text-faint sm:text-[11px]">
            {archive.rolls.length} {archive.rolls.length === 1 ? "roll" : "rolls"}
            {frameCount > 0 && ` · ${frameCount} ${frameCount === 1 ? "frame" : "frames"}`}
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
            orderProfileRolls(archive.rolls, archive.user.profileRollOrder).map((roll, i) => (
              <Reveal key={roll.id} index={i} delay={0.06}>
                <RollCard
                  roll={roll}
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
