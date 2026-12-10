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
import { ArrowDown, ArrowUp, Check, GripVertical, Images, Loader2, Pencil, Trash2, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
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
  reorderLocked = false,
}: {
  photos: EditorPhoto[];
  onChange: React.Dispatch<React.SetStateAction<EditorPhoto[]>>;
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
    setLastClicked(id);
  };

  const persistOrder = async (ordered: EditorPhoto[]) => {
    setOrdering(true);
    try {
      const res = await fetch("/api/photos/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: ordered.map((photo, i) => ({ id: photo.id, orderIndex: i })),
        }),
      });
      if (!res.ok) throw new Error();
      const positions = new Map(ordered.map((p, i) => [p.id, i]));
      onChange(current => current.map(p => ({ ...p, orderIndex: positions.get(p.id) ?? p.orderIndex })).sort((a, b) => a.orderIndex - b.orderIndex));
    } catch {
      toast.error("Couldn't save the new order. Try again.");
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

  const deleteOne = (photo: EditorPhoto, index: number) => {
    confirm({
      title: `Delete frame ${index + 1}?`,
      consequence:
        "The image file is permanently removed from your vault. This can't be undone.",
      confirmLabel: "Delete frame",
      onConfirm: async () => {
        const previous = photos;
        onChange(photos.filter((p) => p.id !== photo.id));
        try {
          const res = await fetch(`/api/photos/${photo.id}`, { method: "DELETE" });
          if (!res.ok) throw new Error();
          toast.success("Frame deleted");
        } catch {
          onChange(previous);
          toast.error("Couldn't delete that frame");
        }
      },
    });
  };

  const deleteSelected = () => {
    const ids = [...selected];
    confirm({
      title: `Delete ${ids.length} ${ids.length === 1 ? "frame" : "frames"}?`,
      consequence:
        "The image files are permanently removed from your vault. This can't be undone.",
      confirmLabel: `Delete ${ids.length}`,
      onConfirm: async () => {
        const previous = photos;
        onChange(photos.filter((p) => !selected.has(p.id)));
        try {
          const res = await fetch("/api/photos/bulk", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ids }),
          });
          if (!res.ok) throw new Error();
          setSelected(new Set());
          toast.success(`${ids.length} ${ids.length === 1 ? "frame" : "frames"} deleted`);
        } catch {
          onChange(previous);
          toast.error("Couldn't delete those frames");
        }
      },
    });
  };


  if (photos.length === 0) {
    return (
      <EmptyState
        icon={Images}
        title="Empty roll"
        description="Drop your scans into the panel above and they'll appear here, ready to reorder and caption."
      />
    );
  }

  return (
    <>
      {/* Selection toolbar */}
      <AnimatePresence>
        {selected.size > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={transition}
            className="sticky top-20 z-20 mb-3 flex items-center gap-3 rounded-lg border border-accent-line bg-surface-overlay/95 p-2.5 shadow-elev-3 backdrop-blur-sm"
          >
            <span className="pl-1 text-sm font-medium text-text">
              {selected.size} selected
            </span>
            <div className="flex-1" />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelected(new Set())}
            >
              Clear
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelected(new Set(photos.map((p) => p.id)))}
            >
              Select all
            </Button>
            <Button size="sm" variant="danger" onClick={deleteSelected}>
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
                            photos.map((p) =>
                              p.id === photo.id ? { ...p, caption } : p
                            )
                          )
                        }
                        onDelete={() => deleteOne(photo, index)}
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
  onDelete: () => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [caption, setCaption] = React.useState(photo.caption ?? "");
  const [saving, setSaving] = React.useState(false);

  const save = async () => {
    const trimmed = caption.trim();
    if (trimmed === (photo.caption ?? "")) {
      setEditing(false);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption: trimmed }),
      });
      if (!res.ok) throw new Error();
      onCaptionSaved(trimmed || null);
      setEditing(false);
    } catch {
      toast.error("Couldn't save that caption");
      setCaption(photo.caption ?? "");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-lg border p-2 transition-colors duration-[--dur-fast] sm:gap-3",
        selected
          ? "border-accent-line bg-accent-soft"
          : "border-line bg-surface-raised hover:border-line-strong",
        dragging && "shadow-elev-3"
      )}
    >
      <div
        {...dragHandleProps}
        aria-label={`Reorder frame ${index + 1}`}
        className="shrink-0 cursor-grab p-1 text-text-faint transition-colors hover:text-text-muted active:cursor-grabbing"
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
          "flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors",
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

      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-surface-inset sm:h-16 sm:w-16">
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
        {editing ? (
          <div className="flex items-center gap-2">
            <input
              autoFocus
              aria-label={`Caption for frame ${index + 1}`}
              value={caption}
              maxLength={300}
              onChange={(event) => setCaption(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") save();
                if (event.key === "Escape") {
                  setCaption(photo.caption ?? "");
                  setEditing(false);
                }
              }}
              onBlur={save}
              placeholder="Add a caption…"
              className="h-9 w-full rounded-md border border-line bg-surface-inset px-2.5 text-sm text-text outline-none focus-visible:outline-2 focus-visible:outline-focus"
            />
            {saving && (
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-text-faint" />
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="group/caption flex w-full items-center gap-2 rounded py-1.5 text-left"
          >
            <span
              className={cn(
                "truncate text-sm",
                photo.caption ? "text-text-muted" : "italic text-text-faint"
              )}
            >
              {photo.caption || "Add a caption"}
            </span>
            <Pencil className="h-3 w-3 shrink-0 text-text-faint opacity-0 transition-opacity group-hover/caption:opacity-100" />
          </button>
        )}
      </div>

      <Tooltip content="Delete frame">
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete frame ${index + 1}`}
          className="shrink-0 rounded-md p-2 text-text-faint transition-colors hover:bg-critical-soft hover:text-critical"
        >
          <X className="h-4 w-4" />
        </button>
      </Tooltip>
    </div>
  );
}
