"use client";

import * as React from "react";
import { motion } from "framer-motion";
import Image from "next/image";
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
  onActiveIndexChange,
}: {
  photos: GalleryPhoto[];
  onOpen: (index: number) => void;
  activeIndex: number;
  onActiveIndexChange: (index: number) => void;
}) {
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const frameRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const [edges, setEdges] = React.useState({ start: false, end: true });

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

    // Label (~22px) + its margin, caption row (32px) + margin, and the
    // vertical padding on the frame column.
    const CHROME = 78;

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
  const scrollToIndex = React.useCallback((index: number) => {
    const scroller = scrollerRef.current;
    const frame = frameRefs.current[index];
    if (!scroller || !frame) return;

    scroller.scrollTo({
      left:
        frame.offsetLeft - (scroller.clientWidth - frame.clientWidth) / 2,
      behavior: "smooth",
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

    onActiveIndexChange(nearest);
    setEdges({
      start: scroller.scrollLeft > 8,
      end: scroller.scrollLeft < scroller.scrollWidth - scroller.clientWidth - 8,
    });
  }, [onActiveIndexChange]);

  // Re-scan once the stage has been measured. Running only on mount scanned
  // zero-width frames and reported the wrong active index.
  React.useEffect(() => {
    if (stage) handleScroll();
  }, [stage, handleScroll]);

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
   * Translate vertical wheel movement to horizontal scroll.
   *
   * Registered non-passively because it calls preventDefault; React's onWheel
   * is passive by default and would log a warning while doing nothing. Trackpad
   * users producing genuine horizontal deltas are left alone.
   */
  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      scroller.scrollLeft += event.deltaY;
    };

    scroller.addEventListener("wheel", onWheel, { passive: false });
    return () => scroller.removeEventListener("wheel", onWheel);
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      scrollToIndex(Math.min(activeIndex + 1, photos.length - 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      scrollToIndex(Math.max(activeIndex - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      scrollToIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      scrollToIndex(photos.length - 1);
    }
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {/* Edge fades hint at content beyond the viewport without a scrollbar. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-surface to-transparent transition-opacity duration-[--dur-base] sm:w-24",
          edges.start ? "opacity-100" : "opacity-0"
        )}
      />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-surface to-transparent transition-opacity duration-[--dur-base] sm:w-24",
          edges.end ? "opacity-100" : "opacity-0"
        )}
      />

      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        onKeyDown={onKeyDown}
        tabIndex={0}
        role="region"
        aria-label="Film strip — use arrow keys to move between frames"
        className={cn(
          "strip-scroll scrollbar-none flex min-h-0 flex-1 items-center gap-6 overflow-x-auto overflow-y-hidden",
          "snap-x snap-mandatory scroll-smooth outline-none sm:gap-12",
          "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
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
              }}
              className="flex shrink-0 snap-center flex-col items-center py-1"
            >
              <span className="mb-2 self-start font-mono text-[10px] tracking-[0.18em] text-text-faint sm:text-[11px]">
                FRAME {String(i + 1).padStart(2, "0")}
              </span>

              <motion.button
                type="button"
                onClick={() => onOpen(i)}
                layoutId={`frame-${photo.id}`}
                transition={softSpring}
                whileHover={{ scale: 1.012 }}
                whileTap={{ scale: 0.995 }}
                aria-label={`Open frame ${i + 1}${photo.caption ? `: ${photo.caption}` : ""} full screen`}
                style={frameBox(ratio)}
                // No manual hiding while the lightbox is open: when two
                // elements share a layoutId, Framer Motion nominates the newest
                // as lead and drives the other to opacity 0 itself. An explicit
                // visibility toggle here just fought that.
                className={cn(
                  "relative block shrink-0 cursor-zoom-in overflow-hidden rounded-sm",
                  "bg-surface-inset ring-1 ring-line",
                  "shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)]",
                  "transition-shadow duration-[--dur-base] hover:ring-line-strong"
                )}
              >
                <Image
                  src={imageSrc(photo, "display")}
                  alt={photo.caption || `Frame ${i + 1}`}
                  fill
                  sizes="(max-width: 640px) 88vw, 60vw"
                  priority={i < 2}
                  className="object-cover"
                  {...(photo.blurDataUrl
                    ? { placeholder: "blur" as const, blurDataURL: photo.blurDataUrl }
                    : {})}
                />
              </motion.button>

              <div
                className="mt-3 h-8 shrink-0 px-1"
                style={{ width: frameBox(ratio)?.width }}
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
      <div className="flex shrink-0 items-center justify-center gap-4 px-6 pb-6 pt-2">
        <button
          type="button"
          onClick={() => scrollToIndex(Math.max(activeIndex - 1, 0))}
          disabled={activeIndex === 0}
          aria-label="Previous frame"
          className="grid size-10 place-items-center rounded text-text-faint transition-colors hover:text-text disabled:opacity-30"
        >
          <span aria-hidden>‹</span>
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

        <span className="font-mono text-[11px] tracking-[0.16em] text-text-faint tabular-nums">
          {String(activeIndex + 1).padStart(2, "0")} / {String(photos.length).padStart(2, "0")}
        </span>

        <button
          type="button"
          onClick={() => scrollToIndex(Math.min(activeIndex + 1, photos.length - 1))}
          disabled={activeIndex === photos.length - 1}
          aria-label="Next frame"
          className="grid size-10 place-items-center rounded text-text-faint transition-colors hover:text-text disabled:opacity-30"
        >
          <span aria-hidden>›</span>
        </button>
      </div>
    </div>
  );
}
