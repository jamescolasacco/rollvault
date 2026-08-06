import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";
import { RollEditor } from "./RollEditor";

const APP_URL = process.env.APP_BASE_URL || "http://localhost:3012";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const roll = await prisma.roll.findUnique({
    where: { id },
    select: { title: true },
  });
  return { title: roll?.title ?? "Roll" };
}

export default async function RollEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) redirect("/login");

  const roll = await prisma.roll.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      dateDeveloped: true,
      coverImage: true,
      showOnProfile: true,
      pinOrder: true,
      filmStock: true,
      camera: true,
      lens: true,
      iso: true,
      lab: true,
      userId: true,
      user: { select: { username: true, emailVerified: true } },
      archives: { select: { id: true } },
      photos: {
        orderBy: { orderIndex: "asc" },
        select: {
          id: true,
          url: true,
          displayUrl: true,
          thumbUrl: true,
          width: true,
          height: true,
          blurDataUrl: true,
          caption: true,
          orderIndex: true,
        },
      },
    },
  });

  if (!roll || roll.userId !== session.user.id) notFound();

  const archives = await prisma.archive.findMany({
    where: { userId: session.user.id },
    orderBy: { title: "asc" },
    select: { id: true, title: true, showOnProfile: true },
  });

  return (
    <RollEditor
      initialRoll={{
        id: roll.id,
        title: roll.title,
        description: roll.description,
        // The date input needs YYYY-MM-DD, not an ISO timestamp.
        dateDeveloped: roll.dateDeveloped
          ? roll.dateDeveloped.toISOString().slice(0, 10)
          : null,
        coverImage: roll.coverImage,
        showOnProfile: roll.showOnProfile,
        filmStock: roll.filmStock,
        camera: roll.camera,
        lens: roll.lens,
        iso: roll.iso,
        lab: roll.lab,
        archiveIds: roll.archives.map((archive) => archive.id),
      }}
      initialPhotos={roll.photos}
      archives={archives}
      username={roll.user.username}
      publicPath={`${APP_URL}/u/${roll.user.username}/${roll.slug || roll.id}`}
      uploadLockMessage={buildUploadVerificationMessage({
        emailVerified: roll.user.emailVerified,
      })}
      isPinned={roll.pinOrder !== null}
    />
  );
}
