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
import { ArrowDown, ArrowUp, Check, GripVertical, Images, Loader2, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { MAX_BULK_DELETE } from "@/lib/uploadLimits";
import { transition } from "@/lib/motion";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/primitives";
import { Tooltip } from "@/components/ui/Tooltip";
import { toast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import type { GalleryPhoto } from "@/components/gallery/types";

export interface EditorPhoto extends GalleryPhoto {
  orderIndex: number;
}

export function FrameList({
  photos,
  onChange,
  onDeleted,
  reorderLocked = false,
}: {
  photos: EditorPhoto[];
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
  const locked = ordering || reorderLocked;

  const clearSelection = () => {
    setSelected(new Set());
    setLastClicked(null);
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
        description="Choose Add frames to upload your scans. You can reorder them and add captions here."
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
            <span role="status" className="flex-1 whitespace-nowrap pl-1 text-sm font-medium text-text max-[400px]:basis-full">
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
            <Button
              size="sm"
              variant="danger"
              disabled={ordering}
              onClick={() => deleteFrames([...selected])}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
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
                        index={index}
                        dragging={snapshot.isDragging}
                        selected={selected.has(photo.id)}
                        onToggleSelect={(shiftKey) =>
                          toggleSelect(photo.id, shiftKey)
                        }
                        moveUp={!locked && index > 0 ? () => handleDragEnd({ source: { index }, destination: { index: index - 1 } }) : undefined}
                        moveDown={!locked && index < photos.length - 1 ? () => handleDragEnd({ source: { index }, destination: { index: index + 1 } }) : undefined}
                        dragHandleProps={draggable.dragHandleProps}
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
  onDelete?: () => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [caption, setCaption] = React.useState(photo.caption ?? "");
  const [saving, setSaving] = React.useState(false);
  const [saveFailed, setSaveFailed] = React.useState(false);
  const captionButton = React.useRef<HTMLButtonElement>(null);
  const captionInput = React.useRef<HTMLInputElement>(null);
  const closing = React.useRef(false);

  const finishEdit = (returnFocus: boolean) => {
    closing.current = true;
    const restoreFocus = returnFocus && document.activeElement === captionInput.current;
    setEditing(false);
    if (restoreFocus) requestAnimationFrame(() => captionButton.current?.focus());
  };

  const save = async (returnFocus: boolean) => {
    if (saving || closing.current) return;
    const trimmed = caption.trim();
    if (trimmed === (photo.caption ?? "")) {
      finishEdit(returnFocus);
      return;
    }

    setSaveFailed(false);
    setSaving(true);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption: trimmed }),
      });
      if (!res.ok) throw new Error();
      onCaptionSaved(trimmed || null);
      finishEdit(returnFocus);
    } catch {
      setSaveFailed(true);
      toast.error("Couldn't save that caption. Your draft is still here.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border p-2 transition-colors duration-(--dur-fast) sm:gap-3",
        selected
          ? "border-accent-line bg-accent-soft"
          : "border-line bg-surface-raised hover:border-line-strong",
        dragging && "shadow-elev-3",
        editing && "max-sm:flex-wrap"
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

      <div className={cn("min-w-0 flex-1", editing && "max-sm:order-last max-sm:basis-full")}>
        {editing ? (
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={captionInput}
              autoFocus
              aria-label={`Caption for frame ${index + 1}`}
              value={caption}
              readOnly={saving}
              maxLength={300}
              onChange={(event) => setCaption(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || saving) return;
                if (event.key === "Enter") {
                  event.preventDefault();
                  void save(true);
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  finishEdit(true);
                }
              }}
              onBlur={() => void save(false)}
              placeholder="Add a caption…"
              className="h-10 min-w-0 flex-1 rounded-md border border-line bg-surface-inset px-2.5 text-base text-text sm:text-sm"
            />
            {saving && (
              <Loader2 aria-label="Saving caption" className="h-3.5 w-3.5 shrink-0 animate-spin text-text-faint" />
            )}
            {saveFailed && (
              <p className="w-full text-xs text-critical" role="alert">
                Unsaved caption. Press Enter or leave the field to retry.
              </p>
            )}
          </div>
        ) : (
          <button
            type="button"
            ref={captionButton}
            aria-label={`Edit caption for frame ${index + 1}${photo.caption ? `, ${photo.caption}` : ""}`}
            onClick={() => {
              closing.current = false;
              setCaption(photo.caption ?? "");
              setSaveFailed(false);
              setEditing(true);
            }}
            className="group/caption flex min-h-10 w-full items-center gap-2 rounded py-1.5 text-left"
          >
            <span
              className={cn(
                "truncate text-sm",
                photo.caption ? "text-text-muted" : "italic text-text-faint"
              )}
            >
              {photo.caption || "Add a caption"}
            </span>
            <Pencil className="h-3 w-3 shrink-0 text-text-faint transition-opacity sm:opacity-0 group-hover/caption:opacity-100 group-focus-visible/caption:opacity-100" />
          </button>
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
    </div>
  );
}
