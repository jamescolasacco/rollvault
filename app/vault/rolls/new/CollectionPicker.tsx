"use client";

import { useRef, useState } from "react";
import { Images, X } from "lucide-react";
import { ALLOWED_IMAGE_MIME_TYPES, MAX_FILE_SIZE_BYTES } from "@/lib/uploadLimits";
import { cn } from "@/lib/cn";

export function CollectionPicker({ files, onChange, disabled }: {
  files: File[];
  onChange: (files: File[]) => void;
  disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function choose(picked: FileList | null) {
    if (!disabled && picked?.length) onChange(Array.from(picked));
  }

  return (
    <div className="space-y-2">
      <input ref={input} type="file" multiple accept={Array.from(ALLOWED_IMAGE_MIME_TYPES).join(",")}
        className="hidden" aria-label="Choose photos for collection" disabled={disabled}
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
            {files.length ? `${files.length} ${files.length === 1 ? "photo" : "photos"} selected` : "Choose photos"}
          </span>
          <span className="max-w-full truncate text-xs text-text-muted">
            {files.length ? "Tap to replace selection" : `Or drop files here · ${MAX_FILE_SIZE_BYTES / 1024 / 1024} MB each`}
          </span>
        </button>
        {files.length > 0 && (
          <button type="button" aria-label="Clear selected photos" disabled={disabled} onClick={() => onChange([])}
            className="absolute right-1 top-1 grid size-10 place-items-center rounded-lg text-text-muted hover:text-text">
            <X size={16} />
          </button>
        )}
      </div>
      <p className="text-xs leading-relaxed text-text-muted">
        Camera, lens, exposure and date are read from each photo when available. You can edit them individually or in a group. GPS data is discarded.
      </p>
    </div>
  );
}
