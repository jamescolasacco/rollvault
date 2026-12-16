"use client";

import * as React from "react";
import Image from "next/image";
import { Dialog } from "@/components/ui/Dialog";
import { aspectOf, type GalleryPhoto } from "@/components/gallery/types";
import { imageSrc } from "@/lib/imageUrl";

export function CaptionDialog({
  photo,
  frame,
  onSaved,
  onClose,
}: {
  photo: GalleryPhoto;
  frame: number;
  onSaved: (caption: string | null) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = React.useState(photo.caption ?? "");
  const [saving, setSaving] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [preview, setPreview] = React.useState<string | null>(imageSrc(photo, "display"));
  const caption = draft.trim();
  const changed = caption !== (photo.caption ?? "").trim();

  async function save() {
    if (saving) return;
    if (!changed) return onClose();
    setFailed(false);
    setSaving(true);
    try {
      const res = await fetch(`/api/photos/${photo.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption }),
      });
      if (!res.ok) throw new Error();
      onSaved(caption || null);
      onClose();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => { if (!open) onClose(); }}
      size="lg"
      surface="gallery"
      title={<><span className="sr-only">Caption for </span>Frame {frame}</>}
      editor={{
        dirty: changed,
        saving,
        label: "Save caption",
        onSave: save,
        error: failed ? "Couldn’t save this caption. Your draft is still here. Try again." : null,
        discardMessage: "Your caption edits will be lost.",
      }}
    >
      <div
        style={{ aspectRatio: aspectOf(photo) }}
        className="relative grid max-h-[min(36rem,calc(var(--editor-height,100dvh)-17rem))] min-h-24 w-full place-items-center overflow-hidden rounded-sm bg-surface-inset"
      >
        {preview ? (
          <Image
            src={preview}
            alt={`Frame ${frame}`}
            fill
            loading="eager"
            sizes="(min-width: 672px) 640px, 100vw"
            className="object-contain"
            onError={() => setPreview(photo.thumbUrl && photo.thumbUrl !== preview ? photo.thumbUrl : null)}
          />
        ) : (
          <p role="status" className="text-sm text-text-muted">Preview unavailable</p>
        )}
      </div>

      <textarea
        data-initial-focus
        aria-label={`Caption for frame ${frame}`}
        value={draft}
        maxLength={300}
        rows={2}
        readOnly={saving}
        enterKeyHint="done"
        placeholder="Add a caption…"
        onChange={(event) => {
          setFailed(false);
          setDraft(event.target.value.replace(/\n/g, " "));
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          void save();
        }}
        className="mt-3 max-h-28 min-h-11 w-full shrink-0 resize-none rounded-md border border-line-strong bg-transparent px-3 py-2.5 text-center font-serif text-base leading-snug italic text-white/70 placeholder:text-text-faint [field-sizing:content]"
      />
      <p className="mt-1 text-right font-mono text-xs text-text-faint tabular-nums">
        {draft.length}/300
      </p>
    </Dialog>
  );
}
