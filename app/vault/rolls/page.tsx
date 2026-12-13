import { requireVaultSession } from "@/lib/vaultSession";
import { prisma } from "@/lib/prisma";
import { Film, Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";
import RollsGrid from "./RollsGrid";

export const metadata = { title: "Rolls" };

export default async function AllRollsPage() {
  const session = await requireVaultSession();

  const rolls = await prisma.roll.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      coverImage: true,
      pinOrder: true,
      showOnProfile: true,
      archives: { where: { showOnProfile: false }, select: { id: true }, take: 1 },
      updatedAt: true,
      createdAt: true,
      dateDeveloped: true,
      filmStock: true,
      filmFormat: true,
      frameSize: true,
      camera: true,
      lens: true,
      iso: true,
      lab: true,
      _count: { select: { photos: true } },
      photos: {
        take: 1,
        orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
        select: { url: true, thumbUrl: true, blurDataUrl: true },
      },
    },
  });

  return (
    <div className="space-y-8">
      <Reveal className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Rolls
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {rolls.length === 0
              ? "Nothing developed yet."
              : `${rolls.length} ${rolls.length === 1 ? "roll" : "rolls"} in your vault.`}
          </p>
        </div>
        {rolls.length > 0 && (
          <ButtonLink href="/vault/rolls/new" className="shrink-0" variant="primary" size="sm">
            <Plus className="h-4 w-4" />
            New roll
          </ButtonLink>
        )}
      </Reveal>

      {rolls.length === 0 ? (
        <Reveal delay={0.05}>
          <EmptyState
            icon={Film}
            title="No rolls developed yet"
            description="Load a roll to give your scans somewhere to live."
            action={
              <ButtonLink href="/vault/rolls/new" variant="primary">Load your first roll</ButtonLink>
            }
          />
        </Reveal>
      ) : (
        <RollsGrid initialRolls={rolls} />
      )}
    </div>
  );
}
