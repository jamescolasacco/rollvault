"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DEMO_FRAMES, DEMO_ROLL } from "./demo/demoData";

export function SampleRoll() {
  const [selected, setSelected] = useState(0);
  const frame = DEMO_FRAMES[selected];
  return (
    <figure className="min-w-0">
      <Link
        href={`/demo#frame-${selected + 1}`}
        className="group relative block aspect-[3/2] overflow-hidden bg-surface-raised"
        aria-label={`Open frame ${selected + 1} full screen. ${frame.caption ?? ""}`}
      >
        <Image
          src={frame.url}
          alt={frame.caption ?? ""}
          fill
          priority={selected === 0}
          sizes="(min-width: 1280px) 686px, (min-width: 900px) 54vw, 100vw"
          className="object-cover"
        />
      </Link>
      <div className="mt-2 grid grid-cols-5 gap-2 sm:mt-3 sm:gap-3" role="group" aria-label="Preview a frame">
        {DEMO_FRAMES.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setSelected(index)}
            aria-label={`Preview frame ${index + 1}. ${photo.caption ?? ""}`}
            aria-pressed={index === selected}
            className="relative aspect-[3/2] min-h-10 cursor-pointer bg-surface-raised outline-offset-2 hover:outline hover:outline-text-muted aria-pressed:outline-2 aria-pressed:outline-text focus-visible:outline-focus"
          >
            <Image
              src={photo.url}
              alt=""
              fill
              sizes="(min-width: 1280px) 128px, (min-width: 900px) 11vw, 20vw"
              className="object-cover"
            />
          </button>
        ))}
      </div>
      <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line-strong pt-3">
        <div className="flex items-baseline gap-3">
          <span className="font-serif text-xl">{DEMO_ROLL.title}</span>
          <span aria-live="polite" aria-atomic="true" className="font-mono text-[11px] tracking-wider text-text-faint">
            <span className="sr-only">Frame </span>
            {String(selected + 1).padStart(2, "0")} / {String(DEMO_FRAMES.length).padStart(2, "0")}
          </span>
        </div>
        <Link href="/demo" className="inline-flex min-h-10 items-center gap-1 text-sm text-text-muted underline underline-offset-4 hover:text-text">
          Open sample roll <ArrowUpRight size={15} />
        </Link>
      </figcaption>
    </figure>
  );
}
