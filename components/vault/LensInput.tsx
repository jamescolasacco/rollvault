"use client";

import { useContext, useId, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Input, Label } from "@/components/ui/Field";
import { buildLensSearch } from "@/lib/lensSearch";
import { HistoryContext } from "./MetadataHistory";

const pageSize = 3;

export function LensInput({ value, onChange, digital, camera, placeholder }: {
  camera: string | null;
  digital: boolean;
  placeholder?: string;
  value: string | null;
  onChange: (name: string) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const { lens } = useContext(HistoryContext);
  const search = useMemo(() => buildLensSearch(lens, digital ? camera : null), [lens, digital, camera]);
  // null means closed. An empty query always opens on history, even on an edit.
  const [query, setQuery] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const result = useMemo(() => query === null ? null : search(query), [query, search]);
  const names = result?.names ?? [];
  const visible = !!result && result.kind !== "empty";
  const label = result?.kind === "recent" ? "Recent lenses" : "Matching lenses";

  function show(text: string | null) {
    setOffset(0);
    setQuery(text);
  }

  function pick(name: string) {
    onChange(name);
    input.current?.focus({ preventScroll: true });
    show(null);
  }

  function movePage(delta: number) {
    // Keep focus when the last page disables the button that was just used.
    input.current?.focus({ preventScroll: true });
    setOffset(offset + delta);
  }

  return (
    <div
      className="contents"
      data-escape-dismiss={visible || undefined}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) show(null);
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || !visible) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          input.current?.focus({ preventScroll: true });
          show(null);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          const buttons = Array.from(choices.current?.querySelectorAll("button") ?? []);
          if (!buttons.length) return;
          event.preventDefault();
          const index = buttons.indexOf(event.target as HTMLButtonElement);
          const next = index + (event.key === "ArrowDown" ? 1 : -1);
          (buttons[next] ?? input.current)?.focus();
        } else if (event.key === "Enter" && event.target === input.current) {
          event.preventDefault();
          show(null);
        }
      }}
    >
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor={id}>Lens</Label>
        <Input
          ref={input}
          id={id}
          name="lens"
          maxLength={digital ? 120 : 80}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder={placeholder ?? (digital ? "Canon RF 50mm f/1.8" : "Canon FD 50mm f/1.4")}
          value={value ?? ""}
          aria-describedby={visible ? id + "-status" : undefined}
          onFocus={() => { if (query === null) show(""); }}
          onClick={() => { if (query === null) show(""); }}
          onChange={(event) => {
            onChange(event.target.value);
            show(event.target.value);
          }}
        />
      </div>
      {visible && (
        <div className="min-w-0 space-y-1.5 sm:col-span-2">
          <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
            <span id={id + "-status"} role="status">
              {result.kind === "narrow" ? "Add a brand, model or focal length to narrow the search." : label}
            </span>
            {names.length > pageSize && (
              <div className="flex items-center gap-1 tabular-nums" onMouseDown={(event) => event.preventDefault()}>
                <button
                  type="button"
                  aria-label="Previous lenses"
                  className="grid size-8 place-items-center rounded-md hover:bg-surface-hover disabled:opacity-30"
                  disabled={offset === 0}
                  onClick={() => movePage(-pageSize)}
                ><ChevronLeft size={16} /></button>
                {offset + 1}–{Math.min(offset + pageSize, names.length)} of {names.length}
                <button
                  type="button"
                  aria-label="Next lenses"
                  className="grid size-8 place-items-center rounded-md hover:bg-surface-hover disabled:opacity-30"
                  disabled={offset + pageSize >= names.length}
                  onClick={() => movePage(pageSize)}
                ><ChevronRight size={16} /></button>
              </div>
            )}
          </div>
          {names.length > 0 && (
            <div className="flex flex-wrap gap-1.5" ref={choices} role="group" aria-label={label}>
              {names.slice(offset, offset + pageSize).map((name) => (
                <button
                  key={name}
                  type="button"
                  className="min-h-9 max-w-full rounded-2xl border border-line bg-surface-inset px-3 py-2 text-left text-xs text-text [overflow-wrap:anywhere] hover:border-accent-line hover:bg-accent-soft focus-visible:outline-focus"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => pick(name)}
                >{name}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
