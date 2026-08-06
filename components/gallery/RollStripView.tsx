"use client";

import * as React from "react";
import { FilmStrip } from "./FilmStrip";
import { Lightbox } from "./Lightbox";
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
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);

  return (
    <>
      <FilmStrip
        photos={photos}
        activeIndex={activeIndex}
        onActiveIndexChange={setActiveIndex}
        onOpen={(index) => {
          setActiveIndex(index);
          setLightboxIndex(index);
        }}
      />

      <Lightbox
        photos={photos}
        index={lightboxIndex}
        rollTitle={rollTitle}
        onIndexChange={(index) => {
          setLightboxIndex(index);
          setActiveIndex(index);
        }}
        onClose={() => setLightboxIndex(null)}
      />
    </>
  );
}
