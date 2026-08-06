import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/Button";
import { GalleryHeader } from "@/components/gallery/GalleryHeader";
import { LockBodyScroll } from "@/components/gallery/LockBodyScroll";
import { RollStripView } from "@/components/gallery/RollStripView";
import { FilmMeta } from "@/components/gallery/FilmMeta";
import { DEMO_FRAMES, DEMO_ROLL } from "./demoData";

export const metadata: Metadata = {
  title: "Demo roll",
  description:
    "See how a roll looks on RollVault — the same viewer your own rolls get.",
};

/**
 * The demo renders through RollStripView and Lightbox, exactly as a real roll
 * does. Nothing here is a mock-up, so the demo cannot drift from the product.
 */
export default function DemoPage() {
  return (
    <div
      data-surface="gallery"
      className="flex h-dvh flex-col overflow-hidden bg-surface text-text"
    >
      <LockBodyScroll />

      <GalleryHeader back={{ href: "/", label: "RollVault" }} />

      {/* Kept deliberately compact: every line here is height taken away from
          the photographs, which are the thing being demonstrated. */}
      <div className="shrink-0 px-6 pb-3 pt-5 text-center">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {DEMO_ROLL.title}
        </h1>
        <p className="mx-auto mt-2 max-w-2xl font-serif text-sm italic text-text-muted sm:text-base">
          {DEMO_ROLL.description}
        </p>
        <div className="mt-3 flex flex-col items-center gap-1.5">
          <FilmMeta roll={DEMO_ROLL} className="justify-center" />
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-text-faint">
            Demo · {DEMO_FRAMES.length} frames · click one to open it full screen
          </p>
        </div>
      </div>

      <RollStripView photos={DEMO_FRAMES} rollTitle={DEMO_ROLL.title} />

      <div className="shrink-0 border-t border-line px-6 py-4 text-center">
        <Link href="/register">
          <Button variant="primary" size="sm">
            Start your own vault
          </Button>
        </Link>
      </div>
    </div>
  );
}
