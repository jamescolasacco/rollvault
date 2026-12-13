import type { GalleryPhoto } from "@/components/gallery/types";

/**
 * Demo content.
 *
 * Held in memory rather than seeded into the database so /demo works on any
 * deployment without setup, and shaped as real GalleryPhoto objects so the
 * demo can be rendered by the actual viewer components. The previous /demo
 * page hand-built a stylised mock of the vault, which meant it could drift
 * from the product and — more to the point — showed the private editor rather
 * than the public gallery a prospective user is actually being sold.
 *
 * Dimensions match the shipped files in public/demo.
 */

const CAPTIONS: Record<number, string> = {
  1: "Wildflowers silhouetted against a peach sky.",
  2: "A white lighthouse above the trees.",
  3: "Late sun on an open field.",
  4: "Railway platforms beneath the city skyline.",
  5: "A suspension bridge across the water.",
};

export const DEMO_FRAMES: GalleryPhoto[] = [1, 2, 3, 4, 5].map((n) => ({
  id: `demo-${n}`,
  url: `/demo/${n}.webp`,
  displayUrl: `/demo/${n}.webp`,
  thumbUrl: `/demo/${n}.webp`,
  width: 2400,
  height: 1600,
  blurDataUrl: null,
  caption: CAPTIONS[n] ?? null,
}));

export const DEMO_ROLL = {
  title: "Coast to city",
  description: "Five frames, from the last light in a field to the river crossing.",
  filmStock: "Kodak Portra 400",
  camera: "Canon AE-1",
  lens: "50mm f/1.4",
  iso: 400,
  lab: "Rapid Photo",
  username: "demo",
};
