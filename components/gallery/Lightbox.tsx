"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { fastTransition, softSpring } from "@/lib/motion";
import { aspectOf, type GalleryPhoto } from "./types";

const ZOOM_LEVEL = 2.4;
/** Horizontal drag past this (or fast enough) advances a frame. */
const SWIPE_DISTANCE = 80;
const SWIPE_VELOCITY = 400;

/**
 * Full-screen photo view.
 *
 * Before this existed there was no way — by click, key or gesture — to see a
 * photograph larger than 35vh anywhere on RollVault.
 *
 * Built on Radix Dialog so focus trap, focus restore, scroll lock, Escape and
 * aria-modal come for free rather than being reimplemented here. The visual
 * layer is Framer Motion: the active image carries a layoutId matching its
 * strip thumbnail, so opening physically grows the thumbnail into the
 * full-screen image instead of cross-fading one in from nowhere.
 */
export function Lightbox({
  photos,
  index,
  onIndexChange,
  onClose,
  rollTitle,
}: {
  photos: GalleryPhoto[];
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  rollTitle: string;
}) {
  const open = index !== null;
  const photo = open ? photos[index] : null;

  const [zoomedIndex, setZoomedIndex] = React.useState<number | null>(null);
  const zoomed = index !== null && zoomedIndex === index;
  const [previousIndex, setPreviousIndex] = React.useState(index);
  if (previousIndex !== index) {
    setPreviousIndex(index);
    setZoomedIndex(null);
  }
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);

  // Reset zoom whenever the frame changes or the lightbox closes — carrying a
  // pan offset across frames leaves the next photo mysteriously off-centre.
  React.useEffect(() => {
    panX.set(0);
    panY.set(0);
  }, [index, panX, panY]);

  const goNext = React.useCallback(() => {
    if (index === null) return;
    onIndexChange((index + 1) % photos.length);
  }, [index, onIndexChange, photos.length]);

  const goPrev = React.useCallback(() => {
    if (index === null) return;
    onIndexChange((index - 1 + photos.length) % photos.length);
  }, [index, onIndexChange, photos.length]);

  React.useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === " " && !(event.target instanceof HTMLElement && event.target.closest("button, a, input"))) {
        event.preventDefault();
        setZoomedIndex((current) => current === index ? null : index);
      }
      // Escape is Radix's to handle.
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, goNext, goPrev, index]);

  // Warm the neighbouring frames so arrowing through a roll doesn't stall on
  // a network round-trip at every step.
  React.useEffect(() => {
    if (index === null) return;
    [index + 1, index - 1].forEach((i) => {
      const neighbour = photos[(i + photos.length) % photos.length];
      if (!neighbour) return;
      const img = new window.Image();
      img.src = imageSrc(neighbour, "display");
    });
  }, [index, photos]);

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <AnimatePresence>
        {open && photo && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fastTransition}
                className="fixed inset-0 z-[200] bg-[#050506]/96 backdrop-blur-md"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content asChild forceMount>
              <motion.div
                data-surface="gallery"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fastTransition}
                className="fixed inset-0 z-[201] flex flex-col outline-none"
              >
                <VisuallyHidden asChild>
                  <DialogPrimitive.Title>
                    {`${rollTitle} — frame ${index + 1} of ${photos.length}`}
                  </DialogPrimitive.Title>
                </VisuallyHidden>

                {/* Chrome */}
                <div className="relative z-10 flex shrink-0 items-center justify-between px-4 py-4 sm:px-6">
                  <span className="font-mono text-xs tracking-[0.16em] text-white/45">
                    {String(index + 1).padStart(2, "0")}
                    <span className="text-white/25"> / {String(photos.length).padStart(2, "0")}</span>
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoomedIndex((current) => current === index ? null : index)}
                      aria-label={zoomed ? "Zoom out" : "Zoom in"}
                      className="rounded-md p-2 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      {zoomed ? (
                        <ZoomOut className="h-4 w-4" />
                      ) : (
                        <ZoomIn className="h-4 w-4" />
                      )}
                    </button>
                    <DialogPrimitive.Close
                      aria-label="Close"
                      className="rounded-md p-2 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </DialogPrimitive.Close>
                  </div>
                </div>

                {/* Stage */}
                <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-16">
                  {photos.length > 1 && (
                    <>
                      <NavButton side="left" onClick={goPrev} />
                      <NavButton side="right" onClick={goNext} />
                    </>
                  )}

                  <motion.div
                    key={photo.id}
                    layoutId={`frame-${photo.id}`}
                    transition={softSpring}
                    drag={zoomed ? true : "x"}
                    dragElastic={zoomed ? 0 : 0.18}
                    dragMomentum={false}
                    dragConstraints={zoomed ? undefined : { left: 0, right: 0 }}
                    style={{ x: panX, y: panY, aspectRatio: String(aspectOf(photo)) }}
                    onDragEnd={(_event, info) => {
                      if (zoomed) return;
                      const { offset, velocity } = info;
                      if (offset.x < -SWIPE_DISTANCE || velocity.x < -SWIPE_VELOCITY) {
                        goNext();
                      } else if (offset.x > SWIPE_DISTANCE || velocity.x > SWIPE_VELOCITY) {
                        goPrev();
                      }
                    }}
                    onDoubleClick={() => setZoomedIndex((current) => current === index ? null : index)}
                    animate={{ scale: zoomed ? ZOOM_LEVEL : 1 }}
                    className={cn(
                      "relative max-h-full max-w-full select-none overflow-hidden",
                      "rounded-sm shadow-[0_30px_90px_-20px_rgba(0,0,0,0.9)]",
                      zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
                      // Constrain by both axes so tall and wide frames each fill
                      // the stage without overflowing it.
                      "h-auto w-auto"
                    )}
                  >
                    <Image
                      src={imageSrc(photo, zoomed ? "full" : "display")}
                      alt={photo.caption || `Frame ${index + 1} of ${rollTitle}`}
                      width={photo.width ?? 1400}
                      height={photo.height ?? 933}
                      // Capped at the display derivative's own long edge:
                      // asking for 1920/2400 here only made Next generate a
                      // larger variant of a 1400px source.
                      sizes="(max-width: 640px) 96vw, (max-width: 1280px) 88vw, 1400px"
                      priority
                      draggable={false}
                      className="max-h-[inherit] w-auto max-w-full object-contain"
                      style={{ maxHeight: "100%", width: "auto" }}
                      {...(photo.blurDataUrl
                        ? { placeholder: "blur" as const, blurDataURL: photo.blurDataUrl }
                        : {})}
                    />
                  </motion.div>
                </div>

                {/* Caption */}
                <div className="relative z-10 flex min-h-[4.5rem] shrink-0 items-start justify-center px-6 py-5">
                  <AnimatePresence mode="wait">
                    {photo.caption ? (
                      <motion.p
                        key={photo.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={fastTransition}
                        className="max-w-2xl text-center font-serif text-sm italic text-white/55 sm:text-base"
                      >
                        {photo.caption}
                      </motion.p>
                    ) : null}
                  </AnimatePresence>
                </div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

function NavButton({
  side,
  onClick,
}: {
  side: "left" | "right";
  onClick: () => void;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous frame" : "Next frame"}
      className={cn(
        "absolute top-1/2 z-20 hidden -translate-y-1/2 rounded-full p-3 sm:block",
        "text-white/40 transition-colors hover:bg-white/10 hover:text-white",
        side === "left" ? "left-2" : "right-2"
      )}
    >
      <Icon className="h-6 w-6" />
    </button>
  );
}
