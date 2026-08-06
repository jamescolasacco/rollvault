import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Film, FolderHeart, Plus, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState, SectionHeader } from "@/components/ui/primitives";
import { VaultRollCard, VaultArchiveCard } from "@/components/vault/VaultCards";
import { CreateArchiveButton } from "./CreateArchiveButton";

const RECENT_LIMIT = 4;

export default async function VaultPage() {
  const session = await getServerSession(authOptions);
  const userId = session!.user.id;
  const username = session!.user.name!;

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
          filmStock: true,
          camera: true,
          lens: true,
          iso: true,
          lab: true,
          _count: { select: { photos: true } },
          photos: {
            take: 1,
            orderBy: { orderIndex: "asc" },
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
    <div className="space-y-12">
      <Reveal className="flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Your vault
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Everything you&apos;ve developed, in one place.
          </p>
        </div>
        <Link href={`/u/${username}`} target="_blank" className="shrink-0">
          <Button variant="secondary" size="sm">
            View public profile
            <ExternalLink className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </Reveal>

      <Reveal delay={0.05} className="grid grid-cols-3 gap-3 sm:gap-4">
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            className="rounded-xl border border-line bg-surface-raised p-4 sm:p-6"
            style={{ transitionDelay: `${i * 40}ms` }}
          >
            <div
              className={`text-2xl font-semibold tabular-nums sm:text-3xl ${
                stat.accent ? "text-accent" : "text-text"
              }`}
            >
              {stat.value.toLocaleString()}
            </div>
            <div className="label-mono mt-1">{stat.label}</div>
          </div>
        ))}
      </Reveal>

      <section className="space-y-5">
        <Reveal delay={0.08}>
          <SectionHeader
            title="Recent rolls"
            description="Your most recently updated work."
            action={
              <Link href="/vault/rolls/new">
                <Button variant="primary" size="sm">
                  <Plus className="h-4 w-4" />
                  New roll
                </Button>
              </Link>
            }
          />
        </Reveal>

        {recentRolls.length === 0 ? (
          <Reveal delay={0.1}>
            <EmptyState
              icon={Film}
              title="No rolls developed yet"
              description="Load your first roll, then drop your scans into it."
              action={
                <Link href="/vault/rolls/new">
                  <Button variant="primary">Load your first roll</Button>
                </Link>
              }
            />
          </Reveal>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {recentRolls.map((roll, i) => (
                <Reveal key={roll.id} index={i} delay={0.1}>
                  <VaultRollCard roll={roll} priority={i < 2} />
                </Reveal>
              ))}
            </div>

            {rollCount > RECENT_LIMIT && (
              <Reveal delay={0.16} className="flex justify-center pt-2">
                <Link href="/vault/rolls">
                  <Button variant="ghost" size="sm">
                    View all {rollCount} rolls
                  </Button>
                </Link>
              </Reveal>
            )}
          </>
        )}
      </section>

      <section className="space-y-5">
        <Reveal delay={0.1}>
          <SectionHeader
            title="Archives"
            description="Group rolls into collections."
            action={<CreateArchiveButton />}
          />
        </Reveal>

        {recentArchives.length === 0 ? (
          <Reveal delay={0.12}>
            <EmptyState
              icon={FolderHeart}
              title="No archives yet"
              description="Archives group rolls into a collection you can share as one link — a trip, a year, a body of work."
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
                <Link href="/vault/archives">
                  <Button variant="ghost" size="sm">
                    View all {archiveCount} archives
                  </Button>
                </Link>
              </Reveal>
            )}
          </>
        )}
      </section>
    </div>
  );
}
