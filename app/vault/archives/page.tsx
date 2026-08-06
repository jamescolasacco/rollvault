import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { FolderHeart } from "lucide-react";
import { Reveal } from "@/components/ui/Reveal";
import { EmptyState } from "@/components/ui/primitives";
import { CreateArchiveButton } from "@/app/vault/CreateArchiveButton";
import ArchivesGrid from "./ArchivesGrid";

export const metadata = { title: "Archives" };

export default async function AllArchivesPage() {
  const session = await getServerSession(authOptions);

  const archives = await prisma.archive.findMany({
    where: { userId: session!.user.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      description: true,
      showOnProfile: true,
      updatedAt: true,
      rolls: { select: { id: true } },
    },
  });

  return (
    <div className="space-y-8">
      <Reveal className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Archives
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            {archives.length === 0
              ? "No collections yet."
              : `${archives.length} ${archives.length === 1 ? "collection" : "collections"}.`}
          </p>
        </div>
        <div className="shrink-0">
          <CreateArchiveButton />
        </div>
      </Reveal>

      {archives.length === 0 ? (
        <Reveal delay={0.05}>
          <EmptyState
            icon={FolderHeart}
            title="No archives created yet"
            description="An archive groups rolls into a collection with its own shareable page — a trip, a year, a body of work."
            action={<CreateArchiveButton variant="primary" />}
          />
        </Reveal>
      ) : (
        <ArchivesGrid initialArchives={archives} />
      )}
    </div>
  );
}
