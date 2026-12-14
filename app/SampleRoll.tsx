"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Maximize2 } from "lucide-react";
import { DEMO_FRAMES, DEMO_ROLL } from "./demo/demoData";

const count = DEMO_FRAMES.length;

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
          sizes="(min-width: 1152px) 603px, (min-width: 900px) 53vw, (min-width: 608px) 576px, calc(100vw - 32px)"
          className="object-cover"
        />
        <span className="absolute right-3 bottom-3 rounded-sm bg-black/60 p-2.5 text-white opacity-0 transition-opacity group-focus-visible:opacity-100 group-hover:opacity-100">
          <Maximize2 aria-hidden size={16} />
        </span>
      </Link>

      <div className="mt-2 bg-surface-active px-2 sm:mt-3 sm:px-3" role="group" aria-label="Preview a frame">
        <div aria-hidden className="sprocket-edge h-3 sm:h-4" />
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {DEMO_FRAMES.map((photo, index) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setSelected(index)}
              aria-label={`Preview frame ${index + 1}. ${photo.caption ?? ""}`}
              aria-pressed={index === selected}
              className="relative aspect-[3/2] min-h-10 w-full min-w-0 cursor-pointer bg-surface-raised opacity-65 transition-opacity hover:opacity-100 focus-visible:opacity-100 aria-pressed:opacity-100 aria-pressed:outline-2 aria-pressed:outline-offset-1 aria-pressed:outline-text focus-visible:outline-focus"
            >
              <Image
                src={photo.url}
                alt=""
                fill
                sizes="(min-width: 900px) 110px, (min-width: 608px) 104px, 18vw"
                className="object-cover"
              />
            </button>
          ))}
        </div>
        <div aria-hidden className="sprocket-edge h-3 sm:h-4" />
      </div>

      <figcaption className="mt-2 flex items-center justify-between gap-2 sm:mt-3">
        <div className="min-w-0">
          <p className="font-serif text-xl tracking-tight">{DEMO_ROLL.title}</p>
          <p className="text-xs text-text-faint">{DEMO_ROLL.camera} · {DEMO_ROLL.filmStock}</p>
        </div>
        <div className="-mr-2.5 flex shrink-0 items-center">
          <span aria-live="polite" aria-atomic="true" className="mr-1 font-mono text-[11px] tracking-wider text-text-muted sm:mr-3">
            <span className="sr-only">Frame </span>
            {String(selected + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
            <span className="sr-only"> {frame.caption}</span>
          </span>
          {[-1, 1].map((step) => (
            <button
              key={step}
              type="button"
              aria-label={step < 0 ? "Previous frame" : "Next frame"}
              onClick={() => setSelected((current) => (current + step + count) % count)}
              className="grid size-11 cursor-pointer place-items-center rounded-full text-text-muted transition-colors hover:bg-surface-hover hover:text-text active:bg-surface-active"
            >
              {step < 0 ? <ArrowLeft size={19} /> : <ArrowRight size={19} />}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
