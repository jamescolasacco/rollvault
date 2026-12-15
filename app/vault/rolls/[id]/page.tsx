import { editorPhoto } from "@/lib/originals";
import { resolvePhotoCamera } from "@/lib/digitalCamera";
import { PHOTO_CAPTURE_SELECT } from "@/lib/photoCapture";
import { ROLL_METADATA_SELECT } from "@/lib/rollCardSelect";
import { notFound } from "next/navigation";
import { requireVaultSession } from "@/lib/vaultSession";
import { prisma } from "@/lib/prisma";
import { buildUploadVerificationMessage } from "@/lib/uploadVerification";
import { RollEditor } from "./RollEditor";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireVaultSession();
  const roll = await prisma.roll.findUnique({
    where: { id, userId: session.user.id },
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
  const session = await requireVaultSession();

  const roll = await prisma.roll.findUnique({
    where: { id, userId: session.user.id },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      dateDeveloped: true,
      dateTaken: true,
      showPhotoDetails: true,
      downloadsSupported: true,
      allowDownloads: true,
      coverImage: true,
      showOnProfile: true,
      pinOrder: true,
      ...ROLL_METADATA_SELECT,
      user: { select: { username: true, emailVerified: true } },
      archives: { select: { id: true } },
      photos: {
        orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          originalKey: true,
          url: true,
          displayUrl: true,
          thumbUrl: true,
          width: true,
          height: true,
          blurDataUrl: true,
          caption: true,
          ...PHOTO_CAPTURE_SELECT,
          orderIndex: true,
        },
      },
    },
  });

  if (!roll) notFound();

  const archives = await prisma.archive.findMany({
    where: { userId: session.user.id },
    orderBy: { title: "asc" },
    select: { id: true, title: true, showOnProfile: true },
  });

  return (
    <RollEditor
      key={roll.id}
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
        isDigital: roll.isDigital,
        showPhotoDetails: roll.showPhotoDetails,
        downloadsSupported: roll.downloadsSupported,
        allowDownloads: roll.allowDownloads,
        sensorFormat: roll.sensorFormat,
        dateTaken: roll.dateTaken?.toISOString().slice(0, 10) ?? null,
        filmStock: roll.filmStock,
        filmFormat: roll.filmFormat,
        frameSize: roll.frameSize,
        camera: roll.camera,
        lens: roll.lens,
        iso: roll.iso,
        lab: roll.lab,
        archiveIds: roll.archives.map((archive) => archive.id),
      }}
      initialPhotos={roll.photos.map(photo => editorPhoto(roll.isDigital ? resolvePhotoCamera(photo) : photo))}
      archives={archives}
      publicPath={`/u/${roll.user.username}/${roll.slug || roll.id}`}
      uploadLockMessage={buildUploadVerificationMessage({
        emailVerified: roll.user.emailVerified,
      })}
      isPinned={roll.pinOrder !== null}
    />
  );
}
