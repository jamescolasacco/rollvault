"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import Image, { getImageProps } from "next/image";
import { ChevronLeft, ChevronRight, Download, Info, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { fastTransition, softSpring } from "@/lib/motion";
import { captureLine } from "@/lib/capture";
import { panLimit, swipeStep } from "./navigation";
import { aspectOf, type GalleryPhoto } from "./types";

const ZOOM_LEVEL = 2.4;
const DISPLAY_SIZES = "(max-width: 640px) 96vw, (max-width: 1280px) 88vw, 1400px";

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
  returnFocus,
  rollTitle,
}: {
  photos: GalleryPhoto[];
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  returnFocus: React.RefObject<HTMLButtonElement | null>;
  rollTitle: string;
}) {
  const open = index !== null;
  const photo = open ? photos[index] : null;
  const detailsId = React.useId();
  const [showDetails, setShowDetails] = React.useState(true);
  const equipment = [photo?.camera, photo?.lens].filter(Boolean).join(" · ");
  const exposure = photo && captureLine({
    focalLength: photo.focalLength, aperture: photo.aperture,
    shutterSpeed: photo.shutterSpeed, iso: photo.iso,
  });
  const hasDetails = Boolean(equipment || exposure || photo?.sensorFormat || photo?.dateTaken);

  const [zoomedIndex, setZoomedIndex] = React.useState<number | null>(null);
  const zoomed = index !== null && zoomedIndex === index;
  const [previousIndex, setPreviousIndex] = React.useState(index);
  if (previousIndex !== index) {
    setPreviousIndex(index);
    setZoomedIndex(null);
    // Respect the viewer's toggle across frames. Reopen with shared details visible.
    if (!open) setShowDetails(true);
  }
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const imageRef = React.useRef<HTMLDivElement>(null);
  const didDrag = React.useRef(false);
  const [limits, setLimits] = React.useState({ x: 0, y: 0 });

  // Bound dragging to the actual scaled photograph. The long and short
  // edges can have very different amounts of travel, especially on a phone.
  React.useLayoutEffect(() => {
    panX.jump(0);
    panY.jump(0);
    const image = imageRef.current;
    const viewport = image?.parentElement;
    if (!zoomed || !image || !viewport) return;

    const observer = new ResizeObserver(() => {
      const x = panLimit(image.clientWidth, viewport.clientWidth, ZOOM_LEVEL);
      const y = panLimit(image.clientHeight, viewport.clientHeight, ZOOM_LEVEL);
      panX.jump(Math.max(-x, Math.min(x, panX.get())));
      panY.jump(Math.max(-y, Math.min(y, panY.get())));
      setLimits({ x, y });
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [index, zoomed, panX, panY]);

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
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (zoomed && event.shiftKey && event.key.startsWith("Arrow")) {
        event.preventDefault();
        const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
        const delta = event.key === "ArrowLeft" || event.key === "ArrowUp" ? 80 : -80;
        const position = horizontal ? panX : panY;
        const limit = horizontal ? limits.x : limits.y;
        position.set(Math.max(-limit, Math.min(limit, position.get() + delta)));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        setZoomedIndex(index);
      } else if (event.key === "-" || event.key === "0") {
        event.preventDefault();
        setZoomedIndex(null);
      } else if (hasDetails && event.key.toLowerCase() === "i" && !event.repeat && !event.isComposing) {
        event.preventDefault();
        setShowDetails((shown) => !shown);
      } else if (event.key === " " && !(event.target instanceof HTMLElement && event.target.closest("button, a, input"))) {
        event.preventDefault();
        setZoomedIndex((current) => current === index ? null : index);
      }
      // Escape is Radix's to handle.
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, goNext, goPrev, index, zoomed, limits, panX, panY, hasDetails]);

  // Match the responsive URLs used by Next Image. Loading the raw file here
  // would download a second copy that the viewer could never reuse.
  React.useEffect(() => {
    if (index === null || photos.length < 2) return;
    const neighbours = new Set([(index + 1) % photos.length, (index - 1 + photos.length) % photos.length]);
    neighbours.forEach((i) => {
      const { props } = getImageProps({
        src: imageSrc(photos[i], "display"), alt: "", fill: true, sizes: DISPLAY_SIZES,
      });
      const img = new window.Image();
      img.fetchPriority = "low";
      img.sizes = DISPLAY_SIZES;
      if (props.srcSet) img.srcset = props.srcSet;
      img.src = props.src;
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

            <DialogPrimitive.Content
              asChild
              forceMount
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                returnFocus.current?.focus({ preventScroll: true });
                returnFocus.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
              }}
            >
              <motion.div
                data-surface="gallery"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fastTransition}
                className="safe-sides fixed inset-0 z-[201] flex flex-col overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] outline-none"
              >
                <VisuallyHidden asChild>
                  <DialogPrimitive.Title aria-live="polite" aria-atomic="true">
                    {`${rollTitle} — frame ${index + 1} of ${photos.length}`}
                  </DialogPrimitive.Title>
                </VisuallyHidden>
                <VisuallyHidden asChild>
                  <DialogPrimitive.Description>
                    {photos.length > 1 && "Swipe or use the left and right arrows to change frames. "}
                    Select the photo or use plus and minus to zoom. Drag or use Shift and the
                    arrow keys to pan. {hasDetails && "Press I to toggle photo details. "}Press Escape to close.
                  </DialogPrimitive.Description>
                </VisuallyHidden>

                {/* Chrome */}
                <div className="relative z-10 flex shrink-0 items-center justify-between px-3 py-2 sm:px-6">
                  <span className="whitespace-nowrap font-mono text-xs tracking-[0.12em] text-white/80 max-[360px]:text-[10px] max-[360px]:tracking-normal">
                    {String(index + 1).padStart(2, "0")}
                    <span className="text-white/55"> / {String(photos.length).padStart(2, "0")}</span>
                  </span>

                  <div className="flex min-w-0 items-center gap-1 max-[400px]:gap-0">
                    <PhotoDownload photo={photo} />
                    {hasDetails && (
                      <button
                        type="button"
                        aria-label="Photo details"
                        title={showDetails ? "Hide photo details (I)" : "Show photo details (I)"}
                        aria-keyshortcuts="I"
                        aria-controls={detailsId}
                        aria-expanded={showDetails}
                        onClick={() => setShowDetails((shown) => !shown)}
                        className="grid size-11 place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white aria-expanded:bg-white/10 aria-expanded:text-white"
                      >
                        <Info className="size-4" aria-hidden />
                      </button>
                    )}
                    {photos.length > 1 && (
                      <>
                        <NavButton side="left" onClick={goPrev} compact />
                        <NavButton side="right" onClick={goNext} compact />
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setZoomedIndex((current) => current === index ? null : index)}
                      aria-label={zoomed ? "Zoom out" : "Zoom in"}
                      className="grid size-11 place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      {zoomed ? (
                        <ZoomOut className="h-4 w-4" />
                      ) : (
                        <ZoomIn className="h-4 w-4" />
                      )}
                    </button>
                    <DialogPrimitive.Close
                      aria-label="Close"
                      className="grid size-11 place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </DialogPrimitive.Close>
                  </div>
                </div>

                {/* Stage */}
                <div className="relative flex min-h-0 flex-1 px-3 sm:px-16">
                  {photos.length > 1 && (
                    <>
                      <NavButton side="left" onClick={goPrev} />
                      <NavButton side="right" onClick={goNext} />
                    </>
                  )}

                  <div className={cn("flex min-w-0 flex-1 items-center justify-center [container-type:size]", zoomed && "overflow-hidden")}>
                    <motion.div
                      ref={imageRef}
                      key={photo.id}
                      layoutId={`frame-${photo.id}`}
                      transition={softSpring}
                      drag={zoomed ? true : photos.length > 1 && "x"}
                      dragElastic={zoomed ? 0 : 0.18}
                      dragMomentum={false}
                      dragConstraints={zoomed
                        ? { left: -limits.x, right: limits.x, top: -limits.y, bottom: limits.y }
                        : { left: 0, right: 0 }}
                      style={{
                        x: panX, y: panY,
                        aspectRatio: String(aspectOf(photo)),
                        width: `min(100cqw, ${100 * aspectOf(photo)}cqh)`,
                      }}
                      onPointerDownCapture={() => { didDrag.current = false; }}
                      onDragStart={() => { didDrag.current = true; }}
                      onDragEnd={(_event, info) => {
                        if (zoomed) return;
                        const step = swipeStep(info.offset, info.velocity.x);
                        if (step === 1) goNext();
                        if (step === -1) goPrev();
                      }}
                      onClick={(event) => {
                        if (didDrag.current || event.detail > 1) return;
                        setZoomedIndex(zoomed ? null : index);
                      }}
                      animate={{ scale: zoomed ? ZOOM_LEVEL : 1 }}
                      className={cn(
                        "relative max-h-full w-full touch-none select-none overflow-hidden",
                        "rounded-sm shadow-[0_30px_90px_-20px_rgba(0,0,0,0.9)]",
                        zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"
                      )}
                    >
                      <Image
                        src={imageSrc(photo, zoomed ? "full" : "display")}
                        alt={photo.caption || `Frame ${index + 1} of ${rollTitle}`}
                        fill
                        unoptimized={zoomed}
                        sizes={DISPLAY_SIZES}
                        priority
                        draggable={false}
                        className="object-contain"
                        {...(photo.blurDataUrl
                          ? { placeholder: "blur" as const, blurDataURL: photo.blurDataUrl }
                          : {})}
                      />
                    </motion.div>
                  </div>
                </div>

                {/* Keep the caption and settings outside the zoomable photo. */}
                <div
                  key={hasDetails && showDetails ? photo.id : "caption"}
                  className={cn(
                    "popup-scroll relative z-10 min-h-12 shrink-0 px-6 py-3 text-center [overflow-wrap:anywhere] sm:min-h-16",
                    hasDetails && showDetails ? "max-h-[36dvh]" : "max-h-[25dvh]"
                  )}
                >
                  {hasDetails && (
                    <div
                      id={detailsId}
                      hidden={!showDetails}
                      aria-live="polite"
                      aria-atomic="true"
                      className={cn("mx-auto max-w-2xl space-y-1 text-xs leading-5 text-white/70", photo.caption && "mb-3")}
                    >
                      {equipment && <p className="text-[13px] text-white/90">{equipment}</p>}
                      {exposure && <p className="font-mono tabular-nums">{exposure}</p>}
                      {(photo.sensorFormat || photo.dateTaken) && (
                        <p className="text-white/60">
                          {photo.sensorFormat}
                          {photo.sensorFormat && photo.dateTaken && " · "}
                          {photo.dateTaken && (
                            <time dateTime={photo.dateTaken}>
                              {new Date(photo.dateTaken).toLocaleDateString("en-US", {
                                month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
                              })}
                            </time>
                          )}
                        </p>
                      )}
                    </div>
                  )}
                  <AnimatePresence mode="wait">
                    {photo.caption ? (
                      <motion.p
                        key={photo.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={fastTransition}
                        className="mx-auto max-w-2xl font-serif text-sm italic text-white/70 sm:text-base"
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

export function PhotoDownload({ photo }: { photo: GalleryPhoto }) {
  if (!photo.downloadUrl) return null;

  // A native link leaves the filename to the server and never prefetches a full JPG.
  return (
    <a
      href={photo.downloadUrl}
      download
      aria-label="Download full-resolution JPG"
      title="Download full-resolution JPG"
      className="grid size-11 place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
    >
      <Download className="size-4" aria-hidden />
    </a>
  );
}

function NavButton({
  side,
  onClick,
  compact,
}: {
  side: "left" | "right";
  onClick: () => void;
  compact?: boolean;
}) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous frame" : "Next frame"}
      className={cn(
        "rounded-full text-white/65 transition-colors hover:bg-white/10 hover:text-white",
        compact
          ? "grid size-11 place-items-center sm:hidden"
          : cn("absolute top-1/2 z-20 hidden -translate-y-1/2 p-3 sm:block", side === "left" ? "left-2" : "right-2")
      )}
    >
      <Icon className={compact ? "size-5" : "size-6"} />
    </button>
  );
}
