"use client";

import { useRef, useState } from "react";
import { Images, X } from "lucide-react";
import { ALLOWED_IMAGE_MIME_TYPES, MAX_FILE_SIZE_BYTES } from "@/lib/uploadLimits";
import { cn } from "@/lib/cn";

export function CollectionPicker({ count, ready, settled, digital, onChange, disabled }: {
  count: number;
  ready: number;
  settled: boolean;
  digital: boolean;
  onChange: (files: File[]) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const progress = ready === count
    ? "Ready"
    : `${ready} of ${count} ready${settled ? ", the rest continue after you create it" : ""}`;

  function choose(picked: FileList | null) {
    if (!disabled && picked?.length) onChange(Array.from(picked));
  }

  return (
    <div className="space-y-2">
      <input ref={input} type="file" multiple accept={Array.from(ALLOWED_IMAGE_MIME_TYPES).join(",")}
        className="hidden" aria-label={digital ? "Choose photos for collection" : "Choose scans for roll"} disabled={disabled}
        onChange={(event) => {
          choose(event.target.files);
          event.target.value = "";
        }} />
      <div
        className={cn("relative rounded-xl border border-dashed transition-colors", dragging
          ? "border-accent bg-accent-soft" : "border-line-strong bg-surface-inset hover:bg-surface-hover")}
        onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files); }}
      >
        <button type="button" disabled={disabled} onClick={() => input.current?.click()}
          className="flex w-full flex-col items-center gap-1 rounded-xl px-8 py-5 text-center">
          <Images className="mb-1 size-6 text-accent" aria-hidden />
          <span className="text-sm font-medium text-text" aria-live="polite">
            {count ? `${count} ${count === 1 ? "photo" : "photos"} selected` : digital ? "Choose photos" : "Choose scans (optional)"}
          </span>
          <span className="max-w-full text-xs text-text-muted">
            {count
              ? `${progress} · Tap to replace`
              : `Or drop files here · ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB each`}
          </span>
        </button>
        {count > 0 && (
          <button type="button" aria-label="Clear selected photos" disabled={disabled} onClick={() => onChange([])}
            className="absolute right-1 top-1 grid size-10 place-items-center rounded-lg text-text-muted hover:text-text">
            <X size={16} />
          </button>
        )}
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        {digital
          ? "Photos upload privately as you fill this out. Camera settings and dates are imported automatically. Gallery previews exclude GPS data."
          : "Scans upload privately as you fill this out. You can also add them later."}
      </p>
    </div>
  );
}
