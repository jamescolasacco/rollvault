import { vaultCaptures } from "@/lib/vaultCaptures";
import { ROLL_METADATA_SELECT } from "@/lib/rollCardSelect";
import { requireVaultSession } from "@/lib/vaultSession";
import { prisma } from "@/lib/prisma";
import { Film, FolderHeart, Plus, ExternalLink } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState, SectionHeader } from "@/components/ui/primitives";
import { VaultRollCard, VaultArchiveCard } from "@/components/vault/VaultCards";
import { InstallApp } from "@/components/vault/InstallApp";
import { CreateArchiveButton } from "./CreateArchiveButton";

const RECENT_LIMIT = 4;

export const metadata = { title: "Your vault" };

export default async function VaultPage() {
  const session = await requireVaultSession();
  const userId = session.user.id;
  const captures = await vaultCaptures(userId);
  const username = session.user.name;

  // Counts come from the database rather than from reducing a fully-hydrated
  // list in JS, so the dashboard doesn't load every roll to render three
  // numbers and four cards.
  const [recentRolls, recentArchives, rollCount, archiveCount, frameCount] =
    await Promise.all([
      prisma.roll.findMany({
        where: { userId },
        // Strictly by recency. Ordering by pinOrder first put NULLs (unpinned)
        // ahead of pinned rolls in SQLite, so pinned work sorted last — and
        // "Recent rolls" should mean recent regardless.
        orderBy: { updatedAt: "desc" },
        take: RECENT_LIMIT,
        select: {
          id: true,
          title: true,
          description: true,
          coverImage: true,
          pinOrder: true,
          showOnProfile: true,
          archives: { where: { showOnProfile: false }, select: { id: true }, take: 1 },
          ...ROLL_METADATA_SELECT,
          _count: { select: { photos: true } },
          photos: {
            take: 1,
            orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
            select: { url: true, thumbUrl: true, blurDataUrl: true },
          },
        },
      }),
      prisma.archive.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: RECENT_LIMIT - 1,
        select: {
          id: true,
          title: true,
          description: true,
          showOnProfile: true,
          rolls: { select: { id: true } },
        },
      }),
      prisma.roll.count({ where: { userId } }),
      prisma.archive.count({ where: { userId } }),
      prisma.photo.count({ where: { roll: { userId } } }),
    ]);

  const stats = [
    { label: "Rolls", value: rollCount, accent: true },
    { label: "Frames", value: frameCount, accent: false },
    { label: "Archives", value: archiveCount, accent: false },
  ];

  return (
    <div className="space-y-9 sm:space-y-12">
      <Reveal>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your vault</h1>
          <ButtonLink href={`/u/${username}`} target="_blank" rel="noopener" variant="secondary" size="sm">
            View public profile
            <ExternalLink className="h-3.5 w-3.5" />
          </ButtonLink>
        </div>
        <dl className="mt-6 grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-surface-raised py-4 sm:py-5">
          {stats.map((stat) => (
            <div key={stat.label} className="flex min-w-0 flex-col-reverse gap-2 px-2 text-center sm:px-6 sm:text-left">
              <dt className="label-mono max-sm:tracking-[0.08em]">{stat.label}</dt>
              <dd className={`text-xl font-semibold tabular-nums sm:text-3xl ${stat.accent ? "text-critical" : "text-text"}`}>
                {stat.value.toLocaleString("en-US")}
              </dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <section className="space-y-4">
        <Reveal delay={0.05}>
          <SectionHeader
            className="flex-row items-center justify-between sm:items-center"
            title="Recent rolls"
            action={rollCount > 0 && (
              <ButtonLink href="/vault/rolls/new" variant="primary" size="sm">
                <Plus className="h-4 w-4" />
                New roll
              </ButtonLink>
            )}
          />
        </Reveal>

        {recentRolls.length === 0 ? (
          <Reveal delay={0.1}>
            <EmptyState
              icon={Film}
              title="No rolls yet"
              description="Create a film or digital roll, then add your photos."
              action={
                <ButtonLink href="/vault/rolls/new" variant="primary">Load your first roll</ButtonLink>
              }
            />
          </Reveal>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {recentRolls.map((roll, i) => (
                <Reveal key={roll.id} index={i} delay={0.1}>
                  <VaultRollCard roll={captures.summarize(roll)} priority={i < 2} />
                </Reveal>
              ))}
            </div>

            {rollCount > RECENT_LIMIT && (
              <Reveal delay={0.16} className="flex justify-center pt-2">
                <ButtonLink href="/vault/rolls" variant="ghost" size="sm">
                  View all {rollCount} rolls
                </ButtonLink>
              </Reveal>
            )}
          </>
        )}
      </section>

      <section className="space-y-5">
        <Reveal delay={0.1}>
          <SectionHeader
            className="flex-row items-center justify-between sm:items-center"
            title="Archives"
            action={archiveCount > 0 && <CreateArchiveButton />}
          />
        </Reveal>

        {recentArchives.length === 0 ? (
          <Reveal delay={0.12}>
            <EmptyState
              icon={FolderHeart}
              title="No archives yet"
              description="Group rolls from a trip, year or project and share them with one link."
              action={<CreateArchiveButton />}
            />
          </Reveal>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recentArchives.map((archive, i) => (
                <Reveal key={archive.id} index={i} delay={0.12}>
                  <VaultArchiveCard archive={archive} />
                </Reveal>
              ))}
            </div>

            {archiveCount > RECENT_LIMIT - 1 && (
              <Reveal delay={0.18} className="flex justify-center pt-2">
                <ButtonLink href="/vault/archives" variant="ghost" size="sm">
                  View all {archiveCount} archives
                </ButtonLink>
              </Reveal>
            )}
          </>
        )}
      </section>
      <InstallApp />
    </div>
  );
}
