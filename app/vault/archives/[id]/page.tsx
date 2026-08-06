import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Film } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";
import { VaultRollCard } from "@/components/vault/VaultCards";
import { ArchiveEditor } from "./ArchiveEditor";

const APP_URL = process.env.APP_BASE_URL || "http://localhost:3012";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const archive = await prisma.archive.findUnique({
    where: { id },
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
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const archive = await prisma.archive.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      description: true,
      showOnProfile: true,
      userId: true,
      user: { select: { username: true } },
      rolls: {
        orderBy: { createdAt: "desc" },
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
      },
    },
  });

  if (!archive || archive.userId !== session.user.id) notFound();

  const frameCount = archive.rolls.reduce(
    (total, roll) => total + roll._count.photos,
    0
  );

  return (
    <div className="space-y-8">
      <ArchiveEditor
        initialArchive={{
          id: archive.id,
          title: archive.title,
          description: archive.description,
          showOnProfile: archive.showOnProfile,
        }}
        publicPath={`${APP_URL}/u/${archive.user.username}/a/${archive.id}`}
        rollCount={archive.rolls.length}
        frameCount={frameCount}
      />

      {archive.rolls.length === 0 ? (
        <Reveal delay={0.05}>
          <EmptyState
            icon={Film}
            title="Archive is empty"
            description="Open any roll, choose Details, and add it to this archive."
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
