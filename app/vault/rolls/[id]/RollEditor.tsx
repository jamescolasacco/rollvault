"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Loader2, Pin, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
import { toast } from "@/components/ui/Toast";
import { Badge } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ShareButton";
import { FilmMeta } from "@/components/gallery/FilmMeta";
import { FrameUploader } from "@/components/vault/FrameUploader";
import { FrameList, type EditorPhoto } from "@/components/vault/FrameList";
import {
  RollSettingsDialog,
  type ArchiveOption,
  type RollSettings,
} from "./RollSettingsDialog";
import { collectionDetails } from "@/lib/photoCapture";
import { cn } from "@/lib/cn";

/**
 * Roll editor shell.
 *
 * Replaces a single 441-line component that handled metadata editing, cover
 * upload, pinning, archive assignment, photo CRUD and reordering inline. Those
 * concerns now live in RollSettingsDialog, FrameUploader and FrameList; this
 * owns only the state they genuinely share.
 */
export function RollEditor({
  initialRoll,
  initialPhotos,
  archives,
  publicPath,
  uploadLockMessage,
  isPinned: initialPinned,
}: {
  initialRoll: RollSettings;
  initialPhotos: EditorPhoto[];
  archives: ArchiveOption[];
  publicPath: string;
  uploadLockMessage: string | null;
  isPinned: boolean;
}) {
  const router = useRouter();
  const [roll, setRoll] = React.useState(initialRoll);
  // FrameUploader refreshes the page data after a digital batch. Pick up
  // its saved export date without resetting other local edits or the queue.
  const [serverDate, setServerDate] = React.useState(initialRoll.dateDeveloped);
  if (serverDate !== initialRoll.dateDeveloped) {
    setServerDate(initialRoll.dateDeveloped);
    setRoll(current => ({ ...current, dateDeveloped: initialRoll.dateDeveloped }));
  }
  const [photos, setPhotos] = React.useState(initialPhotos);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [pinned, setPinned] = React.useState(initialPinned);
  const [pinning, setPinning] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const listed = roll.showOnProfile && !archives.some(
    (archive) => !archive.showOnProfile && roll.archiveIds.includes(archive.id)
  );

  const togglePin = async () => {
    if (!listed && !pinned) {
      toast.error("This roll is unlisted", {
        description: "Check the profile and archive settings in Details before pinning.",
      });
      return;
    }

    const next = !pinned;
    setPinning(true);
    try {
      const res = await fetch(`/api/rolls/${roll.id}/pin`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: next }),
      });

      if (!res.ok) {
        // The endpoint explains refusals precisely (the three-pin limit, an
        // unlisted roll), so surface its reason rather than a generic one.
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't update the pin.");
      }

      setPinned(next);
      router.refresh();
      toast.success(next ? "Pinned to your profile" : "Unpinned");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't update the pin."
      );
    } finally {
      setPinning(false);
    }
  };

  const frameCount = photos.length;
  const nextOrderIndex =
    photos.reduce((max, photo) => Math.max(max, photo.orderIndex), -1) + 1;

  return (
    <div className="space-y-8">
      <div className="space-y-5 border-b border-line pb-6">
        <Link
          href="/vault/rolls"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-text-faint transition-colors hover:text-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All rolls
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {roll.title}
              </h1>
              {!listed && <Badge>Unlisted</Badge>}
            </div>

            {roll.description && (
              <p className="mt-2 max-w-2xl whitespace-pre-line text-pretty text-sm text-text-muted">
                {roll.description}
              </p>
            )}

            <FilmMeta roll={roll.isDigital ? collectionDetails(photos) : roll} className="mt-3" />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1">
            <Tooltip content={pinned ? "Unpin from profile" : "Pin to profile"}>
              <button
                type="button"
                onClick={togglePin}
                disabled={pinning}
                aria-pressed={pinned}
                aria-label={pinned ? "Unpin from profile" : "Pin to profile"}
                className={cn(
                  "rounded-md p-2.5 transition-colors disabled:opacity-50",
                  pinned
                    ? "bg-pin-soft text-pin hover:bg-pin/20"
                    : "text-text-faint hover:bg-surface-hover hover:text-text"
                )}
              >
                {pinning ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Pin className={cn("h-4 w-4", pinned && "fill-pin/25")} />
                )}
              </button>
            </Tooltip>

            <ShareButton url={publicPath} iconOnly label="Share roll" />

            <Link
              href={publicPath}
              target="_blank"
              rel="noopener"
              aria-label="View roll in a new tab"
              className="inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-text-muted hover:bg-surface-hover hover:text-text"
            >
              View roll
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <Button
              variant="secondary"
              size="sm"
              disabled={pinning}
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 className="h-3.5 w-3.5" />
              Details
            </Button>
          </div>
        </div>
      </div>

      {/* grid-cols-1 is minmax(0, 1fr). Without an explicit track the column
          is `auto`, which never shrinks below its widest unbreakable content:
          one long caption or filename (truncated, so nowrap) pushed the whole
          editor past a phone's width. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-24 lg:self-start">
          {roll.allowDownloads && (
            <p className="mb-3 text-xs leading-relaxed text-text-muted">
              <span className="font-medium text-text">Downloads are on.</span>{" "}
              Anyone with the link can save new JPGs with their embedded location data.
            </p>
          )}
          <FrameUploader
            isDigital={roll.isDigital}
            rollId={roll.id}
            nextOrderIndex={nextOrderIndex}
            disabled={Boolean(uploadLockMessage)}
            disabledMessage={uploadLockMessage ?? undefined}
            onActiveChange={setUploading}
            // Frames arrive in completion order; slot each one into place by
            // the position the server stored it at.
            onUploaded={(photo) =>
              setPhotos((current) => {
                if (current.some((frame) => frame.id === photo.id)) return current;
                return [...current, photo].sort((a, b) => a.orderIndex - b.orderIndex);
              })
            }
          />
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold tracking-tight">{roll.isDigital ? "Photos" : "Frames"}</h2>
            <span className="label-mono" role="status">
              {frameCount} {roll.isDigital ? "photo" : "frame"}{frameCount !== 1 && "s"}
            </span>
          </div>

          <FrameList
            isDigital={roll.isDigital}
            allowDownloads={roll.allowDownloads}
            photos={photos}
            onChange={setPhotos}
            onDeleted={(deleted) => {
              if (roll.isDigital) router.refresh();
              // Older rolls can use a frame itself as the custom cover.
              if (roll.coverImage && deleted.some((photo) =>
                [photo.url, photo.thumbUrl, photo.displayUrl].includes(roll.coverImage)
              )) {
                setRoll((current) => ({ ...current, coverImage: null }));
              }
            }}
            reorderLocked={uploading}
          />
        </div>
      </div>

      {settingsOpen && (
        <RollSettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          roll={roll}
          archives={archives}
          uploading={uploading}
          fallbackCover={photos[0]?.thumbUrl ?? photos[0]?.url ?? null}
          missingOriginals={photos.filter((photo) => !photo.hasOriginal).length}
          onCoverChange={(coverImage) => setRoll((current) => ({ ...current, coverImage }))}
          onSaved={(updated, isPinned) => {
            setRoll(updated);
            setPinned(isPinned);
          }}
        />
      )}
    </div>
  );
}
