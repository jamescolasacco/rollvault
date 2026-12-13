import { notFound } from "next/navigation";
import { requireVaultSession } from "@/lib/vaultSession";
import { prisma } from "@/lib/prisma";
import { Film } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";
import { VaultRollCard } from "@/components/vault/VaultCards";
import { ArchiveEditor } from "./ArchiveEditor";
import { ButtonLink } from "@/components/ui/Button";
import { ManageRolls } from "./ManageRolls";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireVaultSession();
  const archive = await prisma.archive.findUnique({
    where: { id, userId: session.user.id },
    select: { title: true },
  });
  return { title: archive?.title ?? "Archive" };
}

export default async function ArchiveDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireVaultSession();
  const userId = session.user.id;

  const archive = await prisma.archive.findUnique({
    where: { id, userId },
    select: {
      id: true,
      title: true,
      description: true,
      showOnProfile: true,
      user: { select: { username: true } },
      rolls: {
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          description: true,
          coverImage: true,
          pinOrder: true,
          showOnProfile: true,
          archives: { where: { showOnProfile: false }, select: { id: true }, take: 1 },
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
      },
    },
  });

  if (!archive) notFound();

  const choices = await prisma.roll.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      filmStock: true,
      filmFormat: true,
      frameSize: true,
      camera: true,
      lens: true,
      iso: true,
      lab: true,
      showOnProfile: true,
      archives: { where: { showOnProfile: false }, select: { id: true }, take: 1 },
      _count: { select: { photos: true } },
    },
  });
  const manageRolls = choices.length > 0 ? (
    <ManageRolls
      archiveId={id}
      listed={archive.showOnProfile}
      rolls={choices.map(({ archives, showOnProfile, ...roll }) => ({
        ...roll,
        shared: showOnProfile && (!archive.showOnProfile || !archives.length),
      }))}
      includedIds={archive.rolls.map((roll) => roll.id)}
    />
  ) : null;

  const frameCount = archive.rolls.reduce(
    (total, roll) => total + roll._count.photos,
    0
  );

  return (
    <div className="space-y-8">
      <ArchiveEditor
        key={archive.id}
        initialArchive={{
          id: archive.id,
          title: archive.title,
          description: archive.description,
          showOnProfile: archive.showOnProfile,
        }}
        publicPath={`/u/${archive.user.username}/a/${archive.id}`}
        rollCount={archive.rolls.length}
        frameCount={frameCount}
        manageRolls={archive.rolls.length > 0 ? manageRolls : null}
      />

      {archive.rolls.length === 0 ? (
        <Reveal delay={0.05}>
          <EmptyState
            icon={Film}
            title="Archive is empty"
            description={manageRolls ? "Choose rolls from your vault to start this collection." : "Create your first roll, then add it to this archive."}
            action={manageRolls ?? <ButtonLink href="/vault/rolls/new" variant="primary">New roll</ButtonLink>}
          />
        </Reveal>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {archive.rolls.map((roll, i) => (
            <Reveal key={roll.id} index={i}>
              <VaultRollCard roll={roll} priority={i < 4} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
