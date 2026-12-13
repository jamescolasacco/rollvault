"use client";

import * as React from "react";
import { FilmStrip } from "./FilmStrip";
import { Lightbox } from "./Lightbox";
import { linkedFrame } from "./navigation";
import type { GalleryPhoto } from "./types";

/**
 * Owns the shared state between the strip and the lightbox.
 *
 * Keeping activeIndex in sync in both directions matters: arrowing through
 * frames in the lightbox scrolls the strip underneath, so closing it leaves
 * you where you actually are rather than where you started.
 */
export function RollStripView({
  photos,
  rollTitle,
}: {
  photos: GalleryPhoto[];
  rollTitle: string;
}) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const activeFrame = React.useRef<HTMLButtonElement>(null);
  const index = Math.min(activeIndex, photos.length - 1);

  React.useEffect(() => {
    function openLinkedFrame() {
      const frame = linkedFrame(window.location.hash, photos.length);
      if (frame === null) return;
      setActiveIndex(frame);
      setOpen(true);
    }
    openLinkedFrame();
    window.addEventListener("hashchange", openLinkedFrame);
    return () => window.removeEventListener("hashchange", openLinkedFrame);
  }, [photos.length]);

  function updateLink(frame: number | null) {
    if (linkedFrame(window.location.hash, photos.length) === null) return;
    const url = new URL(window.location.href);
    url.hash = frame === null ? "" : `frame-${frame + 1}`;
    window.history.replaceState(window.history.state, "", url);
  }

  if (!photos.length) return null;

  return (
    <>
      <FilmStrip
        photos={photos}
        activeIndex={index}
        activeFrame={activeFrame}
        lightboxOpen={open}
        onActiveIndexChange={setActiveIndex}
        onOpen={(index) => {
          setActiveIndex(index);
          setOpen(true);
        }}
      />

      <Lightbox
        photos={photos}
        index={open ? index : null}
        rollTitle={rollTitle}
        onIndexChange={(frame) => {
          setActiveIndex(frame);
          updateLink(frame);
        }}
        onClose={() => {
          setOpen(false);
          updateLink(null);
        }}
        returnFocus={activeFrame}
      />
    </>
  );
}
