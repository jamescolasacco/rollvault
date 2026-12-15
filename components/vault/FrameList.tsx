"use client";

import * as React from "react";
import Image from "next/image";
import {
  DragDropContext,
  Draggable,
  Droppable,
  type DraggableProvidedDragHandleProps,
} from "@hello-pangea/dnd";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Camera, Check, Download, GripVertical, Images, Loader2, Pencil, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { captureLine } from "@/lib/photoCapture";
import { MAX_BULK_DELETE, validateUploadFile } from "@/lib/uploadLimits";
import { transition } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { Tooltip } from "@/components/ui/Tooltip";
import { toast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import type { GalleryPhoto } from "@/components/gallery/types";
import { CaptionDialog } from "./CaptionDialog";
import { PhotoDetailsDialog } from "./PhotoDetailsDialog";

export interface EditorPhoto extends GalleryPhoto {
  orderIndex: number;
  hasOriginal: boolean;
}

export function FrameList({
  photos,
  isDigital,
  allowDownloads,
  onChange,
  onDeleted,
  reorderLocked = false,
}: {
  photos: EditorPhoto[];
  isDigital: boolean;
  allowDownloads: boolean;
  onChange: React.Dispatch<React.SetStateAction<EditorPhoto[]>>;
  onDeleted: (photos: EditorPhoto[]) => void;
  /**
   * Set while uploads are in flight. Their frames were given positions when
   * they were queued, and a reorder renumbers only the frames already here,
   * so it could hand one of those positions to a different frame.
   */
  reorderLocked?: boolean;
}) {
  const { confirm, confirmDialog } = useConfirm();
  const [selection, setSelected] = React.useState<Set<string>>(new Set());
  const [lastClicked, setLastClicked] = React.useState<string | null>(null);
  const selected = new Set(photos.filter(p => selection.has(p.id)).map(p => p.id));
  const [ordering, setOrdering] = React.useState(false);
  // Freeze the target set at open time. Uploads can finish while the dialog is open.
  const [editing, setEditing] = React.useState<{ photos: EditorPhoto[]; fromSelection: boolean } | null>(null);
  const locked = ordering || reorderLocked;

  const clearSelection = () => {
    setSelected(new Set());
    setLastClicked(null);
  };

  const editSelection = () => {
    if (selected.size > MAX_BULK_DELETE) {
      toast.error(`Select up to ${MAX_BULK_DELETE} frames at a time.`);
      return;
    }
    setEditing({ photos: photos.filter((photo) => selected.has(photo.id)), fromSelection: true });
  };

  const toggleSelect = (id: string, shiftKey: boolean) => {
    setSelected((current) => {
      const next = new Set(current);

      if (shiftKey && lastClicked) {
        const from = photos.findIndex((p) => p.id === lastClicked);
        const to = photos.findIndex((p) => p.id === id);
        if (from !== -1 && to !== -1) {
          const [start, end] = from < to ? [from, to] : [to, from];
          for (let i = start; i <= end; i += 1) next.add(photos[i].id);
          return next;
        }
      }

      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    if (!shiftKey || !lastClicked) setLastClicked(id);
  };

  // Apply only the positions. A caption save or an upload can finish between
  // the initial drag and a rollback, so replacing the entire list loses work.
  const applyOrder = (ordered: EditorPhoto[]) => {
    const positions = new Map(ordered.map((photo) => [photo.id, photo.orderIndex]));
    onChange((current) =>
      current
        .map((photo) => ({
          ...photo,
          orderIndex: positions.get(photo.id) ?? photo.orderIndex,
        }))
        .sort((a, b) => a.orderIndex - b.orderIndex)
    );
  };

  const persistOrder = async (ordered: EditorPhoto[]) => {
    setOrdering(true);
    applyOrder(ordered);
    try {
      const res = await fetch("/api/photos/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          previousOrder: photos.map((photo) => photo.id),
          updates: ordered.map((photo, i) => ({ id: photo.id, orderIndex: i })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't save the new order. Try again.");
      }
    } catch (error) {
      applyOrder(photos);
      toast.error(error instanceof Error ? error.message : "Couldn't save the new order.");
    } finally {
      setOrdering(false);
    }
  };

  const handleDragEnd = (result: {
    source: { index: number };
    destination?: { index: number } | null;
  }) => {
    if (locked || !result.destination || result.destination.index === result.source.index) {
      return;
    }

    const next = Array.from(photos);
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);

    const reindexed = next.map((photo, i) => ({ ...photo, orderIndex: i }));
    void persistOrder(reindexed);
  };

  const deleteFrames = (ids: string[], index?: number) => {
    if (ids.length > MAX_BULK_DELETE) {
      toast.error(`Select up to ${MAX_BULK_DELETE} frames at a time.`);
      return;
    }
    const count = `${ids.length} ${ids.length === 1 ? "frame" : "frames"}`;
    const label = index === undefined ? count : `frame ${index + 1}`;
    confirm({
      title: `Delete ${label}?`,
      consequence: ids.length === 1
        ? "The image file is permanently removed from your vault. This can't be undone."
        : "The image files are permanently removed from your vault. This can't be undone.",
      confirmLabel: ids.length === 1 ? "Delete frame" : `Delete ${ids.length}`,
      onConfirm: async () => {
        try {
          const res = ids.length === 1
            ? await fetch(`/api/photos/${ids[0]}`, { method: "DELETE" })
            : await fetch("/api/photos/bulk", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids }),
              });
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || `Couldn't delete ${label}.`);
          }
          const deleted = new Set(ids);
          onChange((current) => current.filter((p) => !deleted.has(p.id)));
          onDeleted(photos.filter((photo) => deleted.has(photo.id)));
          setSelected((current) => new Set([...current].filter((id) => !deleted.has(id))));
          if (lastClicked && deleted.has(lastClicked)) setLastClicked(null);
          toast.success(ids.length === 1 ? "Frame deleted" : `${count} deleted`);
        } catch (error) {
          toast.error(error instanceof Error ? error.message : `Couldn't delete ${label}.`);
        }
      },
    });
  };

  if (photos.length === 0) {
    return (
      <EmptyState
        icon={Images}
        title="Empty roll"
        description={isDigital
          ? "Add photos to import their camera settings. You can edit each photo or select several to update together."
          : "Choose Add frames to upload your photos. You can reorder them and add captions here."}
      />
    );
  }

  return (
    <>
      {locked && (
        <p role="status" className="mb-3 text-xs text-text-muted">
          {ordering ? "Saving order…" : "Reordering is available once uploads finish."}
        </p>
      )}

      {/* Selection toolbar */}
      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={transition}
            className="sticky top-20 z-20 mb-3 flex flex-wrap items-center gap-1 sm:gap-3 rounded-lg border border-accent-line bg-surface-overlay/95 p-2.5 shadow-elev-3 backdrop-blur-sm"
          >
            <span role="status" className={cn("flex-1 whitespace-nowrap pl-1 text-sm font-medium text-text", !isDigital && "max-[400px]:basis-full")}>
              {selected.size} selected
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={clearSelection}
            >
              Clear
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSelected(new Set(photos.slice(0, MAX_BULK_DELETE).map((p) => p.id)));
                setLastClicked(null);
              }}
            >
              {photos.length > MAX_BULK_DELETE ? `First ${MAX_BULK_DELETE}` : "Select all"}
            </Button>
            <div className={isDigital ? "flex gap-2 max-sm:basis-full" : "contents"}>
              {isDigital && (
                <Button size="sm" variant="primary" aria-haspopup="dialog" onClick={editSelection}
                  className="max-sm:h-10 max-sm:flex-1">
                  <Pencil size={14} />
                  Edit details
                </Button>
              )}
              <Button
                size="sm"
                variant="danger"
                className={isDigital ? "max-sm:h-10" : undefined}
                disabled={ordering}
                onClick={() => deleteFrames([...selected])}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="frames">
          {(droppable) => (
            <div
              ref={droppable.innerRef}
              {...droppable.droppableProps}
              className="flex flex-col gap-2"
            >
              {photos.map((photo, index) => (
                <Draggable key={photo.id} draggableId={photo.id} index={index} isDragDisabled={locked}>
                  {(draggable, snapshot) => (
                    <div
                      ref={draggable.innerRef}
                      {...draggable.draggableProps}
                      style={draggable.draggableProps.style}
                      className={snapshot.isDragging ? "z-50" : undefined}
                    >
                      <FrameRow
                        photo={photo}
                        onOriginalAdded={allowDownloads ? () => {
                          onChange(current => current.map(p => p.id === photo.id ? { ...p, hasOriginal: true } : p));
                        } : undefined}
                        index={index}
                        dragging={snapshot.isDragging}
                        selected={selected.has(photo.id)}
                        onToggleSelect={(shiftKey) =>
                          toggleSelect(photo.id, shiftKey)
                        }
                        moveUp={!locked && index > 0 ? () => handleDragEnd({ source: { index }, destination: { index: index - 1 } }) : undefined}
                        moveDown={!locked && index < photos.length - 1 ? () => handleDragEnd({ source: { index }, destination: { index: index + 1 } }) : undefined}
                        dragHandleProps={draggable.dragHandleProps}
                        onEditDetails={isDigital ? () => setEditing({ photos: [photo], fromSelection: false }) : undefined}
                        onCaptionSaved={(caption) =>
                          onChange(
                            (current) => current.map((p) =>
                              p.id === photo.id ? { ...p, caption } : p
                            )
                          )
                        }
                        onDelete={ordering ? undefined : () => deleteFrames([photo.id], index)}
                      />
                    </div>
                  )}
                </Draggable>
              ))}
              {droppable.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {editing && isDigital && (
        <PhotoDetailsDialog
          photos={editing.photos}
          frame={photos.findIndex((photo) => photo.id === editing.photos[0].id) + 1}
          onClose={() => setEditing(null)}
          onSaved={(updates) => {
            const details = new Map(updates.map(({ id, ...capture }) => [id, capture]));
            onChange((current) => current.map((photo) =>
              details.has(photo.id) ? { ...photo, ...details.get(photo.id) } : photo
            ));
            if (editing.fromSelection) clearSelection();
            setEditing(null);
          }}
        />
      )}
      {confirmDialog}
    </>
  );
}

function FrameRow({
  photo,
  index,
  dragging,
  selected,
  onToggleSelect,
  dragHandleProps,
  moveUp,
  moveDown,
  onCaptionSaved,
  onOriginalAdded,
  onEditDetails,
  onDelete,
}: {
  photo: EditorPhoto;
  index: number;
  dragging: boolean;
  selected: boolean;
  onToggleSelect: (shiftKey: boolean) => void;
  moveUp?: () => void;
  moveDown?: () => void;
  dragHandleProps: DraggableProvidedDragHandleProps | null | undefined;
  onCaptionSaved: (caption: string | null) => void;
  onOriginalAdded?: () => void;
  onEditDetails?: () => void;
  onDelete?: () => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const details = onEditDetails ? captureLine(photo) || photo.sensorFormat || photo.dateTaken : "";

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border p-2 transition-colors duration-(--dur-fast) sm:gap-3",
        (onEditDetails || onOriginalAdded) && "flex-wrap gap-y-1 pb-0",
        selected
          ? "border-accent-line bg-accent-soft"
          : "border-line bg-surface-raised hover:border-line-strong",
        dragging && "shadow-elev-3"
      )}
    >
      <div
        {...dragHandleProps}
        aria-label={`Reorder frame ${index + 1}`}
        className={cn(
          "shrink-0 p-1 text-text-faint transition-colors",
          dragHandleProps ? "cursor-grab hover:text-text-muted active:cursor-grabbing" : "opacity-30"
        )}
      >
        <GripVertical className="h-4 w-4" />
      </div>

      {/* Selection checkbox. Shift-click extends from the last click, which is
          what makes deleting a run of bad frames tolerable. */}
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={`Select frame ${index + 1}`}
        onClick={(event) => onToggleSelect(event.shiftKey)}
        className={cn(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors",
          selected
            ? "border-accent bg-accent text-accent-fg"
            : "border-line hover:border-line-strong"
        )}
      >
        {selected && <Check className="h-3 w-3" />}
      </button>

      <div className="flex shrink-0 flex-col">
        <button type="button" className="grid size-6 place-items-center rounded hover:bg-surface-hover disabled:opacity-30" disabled={!moveUp} onClick={moveUp} aria-label={`Move frame ${index + 1} earlier`}><ArrowUp size={14} /></button>
        <button type="button" className="grid size-6 place-items-center rounded hover:bg-surface-hover disabled:opacity-30" disabled={!moveDown} onClick={moveDown} aria-label={`Move frame ${index + 1} later`}><ArrowDown size={14} /></button>
      </div>
      <span className="hidden sm:block w-5 shrink-0 text-right font-mono text-[11px] text-text-faint tabular-nums">
        {index + 1}
      </span>

      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-surface-inset sm:h-16 sm:w-16">
        <Image
          src={imageSrc(photo, "thumb")}
          alt=""
          fill
          sizes="64px"
          className="object-cover"
          {...(photo.blurDataUrl
            ? { placeholder: "blur" as const, blurDataURL: photo.blurDataUrl }
            : {})}
        />
      </div>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={photo.caption
            ? `Edit caption for frame ${index + 1}, ${photo.caption}`
            : `Add caption for frame ${index + 1}`}
          onClick={() => setEditing(true)}
          className={cn(
            "flex min-h-11 max-w-full items-center gap-1.5 rounded-md border border-line px-2 py-1.5 text-left text-[13px] text-text-muted transition-colors hover:border-line-strong hover:bg-surface-hover hover:text-text sm:px-3 sm:text-sm",
            photo.caption ? "w-full justify-between" : "bg-surface-hover"
          )}
        >
          <Pencil className={cn("size-3.5 shrink-0", !photo.caption && "max-[370px]:hidden")} />
          <span className={photo.caption ? "flex-1 truncate" : undefined}>
            {photo.caption || "Add caption"}
          </span>
        </button>
        {editing && (
          <CaptionDialog
            photo={photo}
            frame={index + 1}
            onSaved={onCaptionSaved}
            onClose={() => setEditing(false)}
          />
        )}
      </div>

      <Tooltip content="Delete frame">
        <button
          type="button"
          onClick={onDelete}
          disabled={!onDelete}
          aria-label={`Delete frame ${index + 1}`}
          className="ml-auto shrink-0 rounded-md p-2 text-text-faint transition-colors hover:bg-critical-soft hover:text-critical disabled:opacity-40"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </Tooltip>
      {(onEditDetails || onOriginalAdded) && (
        <div className="flex min-w-0 basis-full items-center gap-2">
          {onEditDetails && (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={`Edit details for frame ${index + 1}`}
              onClick={onEditDetails}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-1 text-left text-xs text-text-muted transition-colors hover:bg-surface-hover hover:text-text"
            >
              <Camera size={15} className="shrink-0 text-text-faint" />
              <span className="min-w-0 flex-1 truncate">{details || "No photo details"}</span>
              <span className="shrink-0 font-medium text-text">Edit details</span>
            </button>
          )}
          {onOriginalAdded && (
            <FrameOriginal photo={photo} frame={index + 1} onAdded={onOriginalAdded} />
          )}
        </div>
      )}
    </div>
  );
}

function FrameOriginal({ photo, frame, onAdded }: { photo: EditorPhoto; frame: number; onAdded: () => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [saving, setSaving] = React.useState(false);
  const style = "ml-auto inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-1 text-xs font-medium text-text-muted hover:bg-surface-hover hover:text-text";
  if (photo.hasOriginal) {
    return (
      <a href={`/api/photos/${encodeURIComponent(photo.id)}/download`} download className={style}
        aria-label={`Download full-resolution JPG for frame ${frame}`}>
        <Download aria-hidden size={15} /> JPG
      </a>
    );
  }

  async function attach(file: File) {
    const error = validateUploadFile(file);
    if (error) return toast.error(error);
    const form = new FormData();
    form.append("file", file);
    setSaving(true);
    try {
      const response = await fetch(`/api/photos/${encodeURIComponent(photo.id)}/original`, { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok || !data.hasOriginal) throw new Error(data.error || "Couldn’t add the original JPG.");
      onAdded();
      toast.success("Original JPG added.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn’t add the original JPG.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <input type="file" accept="image/jpeg" hidden ref={input}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void attach(file);
        }} />
      <button type="button" disabled={saving} aria-label={`Add original JPG for frame ${frame}`}
        className={style} onClick={() => input.current?.click()}>
        {saving ? <Loader2 size={15} className="animate-spin" /> : <Upload aria-hidden size={15} />}
        {saving ? "Adding…" : "Add original JPG"}
      </button>
    </>
  );
}
