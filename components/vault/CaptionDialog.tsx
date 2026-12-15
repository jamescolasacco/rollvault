"use client";

import * as React from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { aspectOf, type GalleryPhoto } from "@/components/gallery/types";
import { Button } from "@/components/ui/Button";
import { useDialogFocus } from "@/components/ui/useDialogFocus";
import { imageSrc } from "@/lib/imageUrl";
import { scaleIn } from "@/lib/motion";

// Mobile browsers can pan or shrink the visible area for the keyboard
// while leaving 100dvh unchanged. Keep the whole editor in that area.
function useVisibleArea() {
  const [area, setArea] = React.useState<React.CSSProperties>();
  React.useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const sync = () => setArea({ top: viewport.offsetTop, height: viewport.height });
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
    };
  }, []);
  return area;
}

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
  const focus = useDialogFocus();
  const area = useVisibleArea();
  const [draft, setDraft] = React.useState(photo.caption ?? "");
  const [saving, setSaving] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [preview, setPreview] = React.useState<string | null>(imageSrc(photo, "display"));
  const caption = draft.trim();
  const changed = caption !== (photo.caption ?? "");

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
    <Dialog.Root open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay
          style={area}
          data-surface="gallery"
          className="fixed inset-x-0 top-0 z-[100] flex h-dvh items-center justify-center bg-black/75 px-[max(0.75rem,env(safe-area-inset-left),env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm"
        >
          <Dialog.Content
            {...focus}
            asChild
            aria-describedby={undefined}
            onPointerDownOutside={(event) => { if (changed) event.preventDefault(); }}
            onEscapeKeyDown={(event) => { if (event.isComposing) event.preventDefault(); }}
          >
            <motion.div
              variants={scaleIn}
              initial="hidden"
              animate="visible"
              className="popup-scroll flex max-h-full w-full max-w-2xl flex-col rounded-xl border border-line-strong bg-surface-raised px-3 pb-3 shadow-elev-4 sm:px-5 sm:pb-4"
            >
              <div className="flex shrink-0 items-center justify-between sm:py-1">
                <Dialog.Title className="label-mono">
                  <span className="sr-only">Caption for </span>Frame {frame}
                </Dialog.Title>
                <Dialog.Close
                  aria-label="Close dialog"
                  disabled={saving}
                  className="-mr-2 grid size-11 place-items-center rounded-md text-text-muted hover:text-text"
                >
                  <X size={18} />
                </Dialog.Close>
              </div>

              <div
                style={{ aspectRatio: aspectOf(photo) }}
                className="relative grid max-h-[min(65dvh,36rem)] min-h-24 w-full place-items-center overflow-hidden rounded-sm bg-surface-inset"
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
                onChange={(event) => setDraft(event.target.value.replace(/\n/g, " "))}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  void save();
                }}
                className="my-3 max-h-28 min-h-11 w-full shrink-0 resize-none rounded-md border border-line-strong bg-transparent px-3 py-2.5 text-center font-serif text-base leading-snug italic text-white/70 placeholder:text-text-faint [field-sizing:content]"
              />
              {failed && (
                <p role="alert" className="mb-3 text-sm text-critical">
                  Couldn’t save this caption. Your draft is still here. Try again.
                </p>
              )}
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                <span className="mr-auto font-mono text-xs text-text-faint tabular-nums">
                  {draft.length}/300
                </span>
                <Dialog.Close asChild>
                  <Button type="button" variant="ghost" disabled={saving} className="h-11 px-3">Cancel</Button>
                </Dialog.Close>
                <Button type="button" variant="primary" loading={saving} onClick={save} className="h-11 px-3">
                  {saving ? "Saving…" : "Save caption"}
                </Button>
              </div>
            </motion.div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
