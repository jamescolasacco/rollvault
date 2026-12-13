"use client";

import * as React from "react";
import { motion } from "framer-motion";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { softSpring } from "@/lib/motion";
import { aspectOf, type GalleryPhoto } from "./types";

/**
 * The horizontal film strip.
 *
 * Frames are sized off the container height rather than capped at 35vh as
 * before, so a photograph fills most of the stage. Everything else here
 * exists to make lateral scrolling on a desktop pointer not feel hostile:
 * the wheel is translated to horizontal movement, arrow keys step frame to
 * frame, and the strip reports which frame is centred.
 */
export function FilmStrip({
  photos,
  onOpen,
  activeIndex,
  activeFrame,
  lightboxOpen,
  onActiveIndexChange,
}: {
  photos: GalleryPhoto[];
  onOpen: (index: number) => void;
  activeIndex: number;
  activeFrame: React.RefObject<HTMLButtonElement | null>;
  lightboxOpen: boolean;
  onActiveIndexChange: (index: number) => void;
}) {
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const frameRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const [edges, setEdges] = React.useState({ start: false, end: photos.length > 1 });

  /**
   * Frame height is measured rather than expressed in vh.
   *
   * A vh constant can't know how much room the header and title block above
   * actually took — a roll with a long description clipped its frame labels.
   * Deriving it from flex instead created a circular dependency (width from
   * aspect-ratio, height from flex, caption width from the column), which
   * collapsed the frames entirely. Measuring the scroller sidesteps both:
   * height is a definite pixel value, so aspect-ratio can resolve width.
   */
  const [stage, setStage] = React.useState<{
    height: number;
    width: number;
    maxWidth: number;
  } | null>(null);

  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    // Label + its margin, caption row (40px) + margin, and the
    // vertical padding on the frame column.
    const CHROME = 88;

    const measure = () => {
      const available = scroller.clientHeight - CHROME;
      setStage({
        height: Math.max(180, Math.min(available, 720)),
        width: scroller.clientWidth,
        maxWidth: scroller.clientWidth * 0.88,
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  /**
   * Both dimensions are derived from the aspect ratio.
   *
   * Setting a height and capping width with max-width let the cap win on
   * narrow screens, producing a near-square box that object-cover then
   * cropped — a 3:2 frame lost its edges on mobile. Deriving width from
   * height and then re-deriving height when the width cap binds keeps the
   * frame exactly its own shape at every viewport.
   */
  const frameBox = React.useCallback(
    (ratio: number) => {
      if (!stage) return undefined;
      let width = stage.height * ratio;
      let height = stage.height;
      if (width > stage.maxWidth) {
        width = stage.maxWidth;
        height = width / ratio;
      }
      return { width, height };
    },
    [stage]
  );

  /** Centre a frame in the viewport. */
  const scrollToIndex = React.useCallback((index: number, behavior: ScrollBehavior = "auto") => {
    const scroller = scrollerRef.current;
    const frame = frameRefs.current[index];
    if (!scroller || !frame) return;

    scroller.scrollTo({
      left:
        frame.offsetLeft - (scroller.clientWidth - frame.clientWidth) / 2,
      // "auto" follows CSS, including the user's reduced motion preference.
      behavior,
    });
  }, []);

  // Track which frame is centred, and whether either edge has been reached.
  const handleScroll = React.useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const centre = scroller.scrollLeft + scroller.clientWidth / 2;
    let nearest = 0;
    let nearestDistance = Infinity;

    frameRefs.current.forEach((frame, i) => {
      if (!frame) return;
      const frameCentre = frame.offsetLeft + frame.clientWidth / 2;
      const distance = Math.abs(frameCentre - centre);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = i;
      }
    });

    if (!lightboxOpen) onActiveIndexChange(nearest);
    const start = scroller.scrollLeft > 2;
    const end = scroller.scrollLeft < scroller.scrollWidth - scroller.clientWidth - 2;
    setEdges((prev) => prev.start === start && prev.end === end ? prev : { start, end });
  }, [onActiveIndexChange, lightboxOpen]);

  // Keep the same photograph centred on rotation and while browsing the
  // lightbox. Ordinary scroll updates must never snap a touch drag mid-gesture.
  const recenter = React.useEffectEvent(() => scrollToIndex(activeIndex, "instant"));
  React.useLayoutEffect(() => {
    if (stage) recenter();
  }, [stage]);
  React.useLayoutEffect(() => {
    if (lightboxOpen) scrollToIndex(activeIndex, "instant");
    else if (scrollerRef.current?.contains(document.activeElement)) {
      // A trackpad scroll after keyboard navigation should move focus too.
      activeFrame.current?.focus({ preventScroll: true });
    }
  }, [lightboxOpen, activeIndex, activeFrame, scrollToIndex]);

  /**
   * Spacers are half the leading/trailing frame's own width, so the first and
   * last frames can actually reach the centre of the viewport. A fixed clamp()
   * couldn't track the measured frame width, which left frame 01 off-centre
   * and the position indicator reporting the wrong frame on load.
   */
  const edgeSpacer = (photo: GalleryPhoto | undefined) => {
    if (!stage || !photo) return undefined;
    const box = frameBox(aspectOf(photo));
    return Math.max(0, (stage.width - (box?.width ?? 0)) / 2);
  };

  /**
   * A wheel notch is much shorter than the distance between snap points.
   * Step a frame per gesture so the browser doesn't immediately snap back.
   * Horizontal trackpads and pages needing vertical scroll stay native.
   */
  const step = React.useEffectEvent((direction: number) => {
    scrollToIndex(Math.min(photos.length - 1, Math.max(0, activeIndex + direction)));
  });
  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    let lastWheel = -Infinity;
    let direction = 0;
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const page = scroller.closest("main");
      if (page && page.scrollHeight > page.clientHeight + 1) return;
      event.preventDefault();
      const nextDirection = Math.sign(event.deltaY);
      if (nextDirection !== direction || event.timeStamp - lastWheel > 150) {
        step(nextDirection);
      }
      lastWheel = event.timeStamp;
      direction = nextDirection;
    };

    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, []);

  React.useEffect(() => {
    if (lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const scroller = scrollerRef.current;
      const focused = document.activeElement;
      const inStrip = scroller?.parentElement?.contains(focused);
      if (!inStrip && focused !== document.body && focused !== scroller?.closest("main")) return;
      let next: number;
      if (event.key === "ArrowRight") next = Math.min(activeIndex + 1, photos.length - 1);
      else if (event.key === "ArrowLeft") next = Math.max(activeIndex - 1, 0);
      else if (event.key === "Home" && inStrip) next = 0;
      else if (event.key === "End" && inStrip) next = photos.length - 1;
      else return;
      event.preventDefault();
      // Enter should always open the photograph the arrow key just selected.
      const frame = frameRefs.current[next];
      frame?.querySelector("button")?.focus({ preventScroll: true });
      frame?.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" });
      onActiveIndexChange(next);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, activeIndex, photos.length, onActiveIndexChange]);

  return (
    <div className="relative flex min-h-[22rem] flex-1 flex-col">
      {/* Edge fades hint at content beyond the viewport without a scrollbar. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 z-10 w-[6vw] max-w-24 bg-gradient-to-r from-surface to-transparent transition-opacity duration-(--dur-base)",
          edges.start ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 z-10 w-[6vw] max-w-24 bg-gradient-to-l from-surface to-transparent transition-opacity duration-(--dur-base)",
          edges.end ? "opacity-100" : "opacity-0"
        )}
      />

      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        role="region"
        aria-label="Film strip — use arrow keys to move between frames"
        className={cn(
          "strip-scroll scrollbar-none relative flex min-h-0 flex-1 items-center overflow-x-auto overflow-y-hidden",
          "snap-x snap-mandatory"
        )}
      >
        {/* Spacers let the first and last frames reach the centre. */}
        <div
          className="shrink-0"
          style={{ width: edgeSpacer(photos[0]) }}
          aria-hidden
        />

        {photos.map((photo, i) => {
          const ratio = aspectOf(photo);

          return (
            <div
              key={photo.id}
              ref={(el) => {
                frameRefs.current[i] = el;
                // The motion button's external ref is only attached at mount.
                // Resolve it via the column when the active frame changes.
                if (activeIndex === i) activeFrame.current = el?.querySelector("button") ?? null;
              }}
              className={cn("flex shrink-0 snap-center flex-col items-center py-1", i > 0 && "ml-6 sm:ml-12")}
            >
              <span className="mb-2 self-start font-mono text-[10px] tracking-[0.18em] text-text-faint sm:text-[11px]">
                FRAME {String(i + 1).padStart(2, "0")}
              </span>

              <motion.button
                type="button"
                tabIndex={activeIndex === i ? 0 : -1}
                aria-haspopup="dialog"
                onClick={() => onOpen(i)}
                layoutId={`frame-${photo.id}`}
                transition={softSpring}
                whileHover={{ scale: 1.012 }}
                whileTap={{ scale: 0.995 }}
                aria-label={`Open frame ${i + 1} full screen${photo.caption ? ` — ${photo.caption}` : ""}`}
                style={frameBox(ratio) ?? {
                  width: `min(88vw, ${ratio * 40}dvh)`,
                  aspectRatio: String(ratio),
                }}
                // No manual hiding while the lightbox is open: when two
                // elements share a layoutId, Framer Motion nominates the newest
                // as lead and drives the other to opacity 0 itself. An explicit
                // visibility toggle here just fought that.
                className={cn(
                  "relative block shrink-0 cursor-zoom-in overflow-hidden rounded-sm",
                  "bg-surface-inset ring-1 ring-line",
                  "shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]",
                  "transition-shadow duration-(--dur-base) hover:ring-line-strong"
                )}
              >
                <Image
                  src={imageSrc(photo, "display")}
                  alt={photo.caption || `Frame ${i + 1}`}
                  fill
                  sizes="(max-width: 640px) 88vw, 60vw"
                  priority={i < 2}
                  className="object-contain"
                  {...(photo.blurDataUrl
                    ? { placeholder: "blur" as const, blurDataURL: photo.blurDataUrl }
                    : {})}
                />
              </motion.button>

              <div
                className="mt-3 h-10 shrink-0 px-1 [overflow-wrap:anywhere]"
                style={{ width: frameBox(ratio)?.width ?? `min(88vw, ${ratio * 40}dvh)` }}
              >
                {photo.caption && (
                  <p className="line-clamp-2 text-center font-serif text-xs italic text-text-subtle sm:text-sm">
                    {photo.caption}
                  </p>
                )}
              </div>
            </div>
          );
        })}

        <div
          className="shrink-0"
          style={{ width: edgeSpacer(photos[photos.length - 1]) }}
          aria-hidden
        />
      </div>

      {/* Position indicator. A progress line rather than dots, because a
          36-frame roll would produce 36 unreadable dots. */}
      <div className="flex shrink-0 items-center justify-center gap-3 px-4 pb-5 pt-2 sm:gap-4">
        <button
          type="button"
          onClick={() => scrollToIndex(Math.max(activeIndex - 1, 0))}
          disabled={activeIndex === 0}
          aria-label="Previous frame"
          className="grid size-11 shrink-0 place-items-center rounded-full text-text-muted transition-colors enabled:hover:bg-surface-hover enabled:hover:text-text disabled:opacity-30"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>

        <div className="relative h-px w-32 overflow-hidden bg-line-strong sm:w-48">
          <motion.div
            className="absolute inset-y-0 left-0 bg-text-muted"
            animate={{
              width: `${((activeIndex + 1) / photos.length) * 100}%`,
            }}
            transition={softSpring}
          />
        </div>

        <span aria-live="polite" aria-atomic="true" className="shrink-0 font-mono text-[11px] tracking-[0.16em] text-text-subtle tabular-nums">
          {String(activeIndex + 1).padStart(2, "0")} / {String(photos.length).padStart(2, "0")}
        </span>

        <button
          type="button"
          onClick={() => scrollToIndex(Math.min(activeIndex + 1, photos.length - 1))}
          disabled={activeIndex === photos.length - 1}
          aria-label="Next frame"
          className="grid size-11 shrink-0 place-items-center rounded-full text-text-muted transition-colors enabled:hover:bg-surface-hover enabled:hover:text-text disabled:opacity-30"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
