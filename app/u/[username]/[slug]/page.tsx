import { resolvePhotoCamera } from "@/lib/digitalCamera";
import { PHOTO_CAPTURE_SELECT, collectionDetails } from "@/lib/photoCapture";
import { ROLL_METADATA_SELECT } from "@/lib/rollCardSelect";
import { captureSummary } from "@/lib/capture";
import type { Metadata } from "next";
import { cache } from "react";
import { missingPublicPage } from "@/lib/publicPath";
import { prisma } from "@/lib/prisma";
import { imageSrc } from "@/lib/imageUrl";
import { GalleryHeader } from "@/components/gallery/GalleryHeader";
import { LockBodyScroll } from "@/components/gallery/LockBodyScroll";
import { RollStripView } from "@/components/gallery/RollStripView";
import { FilmMeta } from "@/components/gallery/FilmMeta";
import { EmptyState } from "@/components/ui/primitives";
import { Film } from "lucide-react";

const PHOTO_FIELDS = {
  id: true,
  url: true,
  displayUrl: true,
  thumbUrl: true,
  width: true,
  height: true,
  blurDataUrl: true,
  caption: true,
} as const;

/**
 * Resolved by slug or id, but always scoped to the username in the URL — a
 * roll should not be reachable through another photographer's path.
 */
const getRoll = cache(async (username: string, slug: string) => {
  const roll = await prisma.roll.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
      user: { username },
    },
    select: {
      id: true,
      title: true,
      coverImage: true,
      description: true,
      showOnProfile: true,
      archives: { where: { showOnProfile: false }, select: { id: true }, take: 1 },
      dateDeveloped: true,
      showPhotoDetails: true,
      downloadsSupported: true,
      allowDownloads: true,
      createdAt: true,
      ...ROLL_METADATA_SELECT,
      photos: {
        orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
        select: { ...PHOTO_FIELDS, ...PHOTO_CAPTURE_SELECT, originalKey: true },
      },
    },
  });
  if (!roll) return null;
  const publish = roll.isDigital && roll.showPhotoDetails;
  // Strip private settings before passing props to any client component.
  // Hiding an info button alone would leave those tags in the page payload.
  const photos = roll.photos.map(({ originalKey, ...photo }) => {
    const { id, url, displayUrl, thumbUrl, width, height, blurDataUrl, caption } = photo;
    const frame = publish ? resolvePhotoCamera(photo) : { id, url, displayUrl, thumbUrl, width, height, blurDataUrl, caption };
    return roll.downloadsSupported && roll.allowDownloads && originalKey
      ? { ...frame, downloadUrl: `/api/photos/${encodeURIComponent(id)}/download` }
      : frame;
  });
  if (!roll.isDigital) return { ...roll, isDigital: false as const, photos, dateTaken: null };
  const summary = collectionDetails(publish ? roll.photos : []);
  return { ...roll, ...summary, iso: null, photos };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string; slug: string }>;
}): Promise<Metadata> {
  const { username, slug } = await params;
  const roll = await getRoll(username, slug);

  if (!roll) return { title: "Roll not found" };

  const description =
    roll.description ||
    [captureSummary(roll), roll.camera].filter(Boolean).join(" · ") ||
    `${roll.photos.length} ${roll.photos.length === 1 ? "frame" : "frames"} by @${username} on RollVault.`;

  const cover = roll.coverImage || (roll.photos[0] ? imageSrc(roll.photos[0], "display") : undefined);

  return {
    title: `${roll.title} · @${username}`,
    ...((!roll.showOnProfile || roll.archives.length) && { robots: { index: false, follow: false } }),
    description,
    openGraph: {
      title: roll.title,
      description,
      type: "article",
      ...(cover && { images: [{ url: cover }] }),
    },
    twitter: {
      card: "summary_large_image",
      title: roll.title,
      description,
      ...(cover && { images: [cover] }),
    },
  };
}

export default async function PublicRollPage({
  params,
}: {
  params: Promise<{ username: string; slug: string }>;
}) {
  const { username, slug } = await params;
  const roll = await getRoll(username, slug);

  if (!roll) missingPublicPage(username, `/${encodeURIComponent(slug)}`);

  const rollDate = roll.dateDeveloped ?? (roll.dateTaken ? new Date(roll.dateTaken) : roll.createdAt);

  return (
    // data-surface="gallery" flips the token layer: accent collapses to
    // neutral and --grain-opacity goes to 0, so nothing tints the photographs.
    <main
      data-surface="gallery"
      className="flex h-dvh flex-col overflow-x-hidden overflow-y-auto bg-surface text-text"
    >
      <LockBodyScroll />

      <GalleryHeader back={{ href: `/u/${username}`, label: `@${username}` }} />

      <div className="shrink-0 px-6 pb-4 pt-6 text-center [overflow-wrap:anywhere] sm:pt-8">
        <h1 className="text-2xl font-semibold tracking-tight text-text sm:text-4xl">
          {roll.title}
        </h1>

        {roll.description && (
          <p className="mx-auto mt-3 max-w-2xl whitespace-pre-line font-serif text-base italic text-text-muted sm:text-lg">
            {roll.description}
          </p>
        )}

        <div className="mt-4 flex flex-col items-center gap-2">
          <FilmMeta roll={roll} className="justify-center" />
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-faint sm:text-[11px]">
            {roll.photos.length} {roll.isDigital ? "photo" : "frame"}{roll.photos.length !== 1 && "s"} ·{" "}
            {roll.dateDeveloped && (roll.isDigital ? "Exported " : "Developed ")}
            <time dateTime={rollDate.toISOString().slice(0, 10)}>
              {rollDate.toLocaleDateString("en-US", {
                day: roll.dateDeveloped ? "numeric" : undefined,
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </time>
          </p>
        </div>
      </div>

      {roll.photos.length === 0 ? (
        <div className="flex flex-1 items-center justify-center px-6 pb-16">
          <EmptyState
            icon={Film}
            title="No frames yet"
            description="This roll has been loaded but no frames have been added to it."
            className="w-full max-w-md"
          />
        </div>
      ) : (
        <RollStripView key={roll.id} photos={roll.photos} rollTitle={roll.title} />
      )}
    </main>
  );
}
