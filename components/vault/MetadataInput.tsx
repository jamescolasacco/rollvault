"use client";

import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Input, Label } from "@/components/ui/Field";
import { buildEntrySearch, displayValue, type Entry, type EntryField } from "@/lib/entrySuggestions";
import type { CatalogEntry } from "@/lib/metadataSearch";
import { HistoryContext } from "./MetadataHistory";

const pageSize = 3;
const delay = 300;
const noCatalog: CatalogEntry[] = [];
const nouns: Record<EntryField, string> = {
  camera: "cameras", lens: "lenses", filmStock: "films", lab: "labs", sensorFormat: "sensors",
  formatChoice: "formats", filmFormat: "formats", frameSize: "frames", iso: "speeds",
  aperture: "apertures", shutterSpeed: "speeds", focalLength: "lengths",
};

type Request = { text: string; full?: boolean };

export function MetadataInput({
  name, label, placeholder, value, catalog = noCatalog, onChange, action, onBlur,
  maxLength = 80, digital = false, camera, inputMode, filmFormat, boxSpeed = false,
}: {
  name: EntryField;
  label: string;
  placeholder: string;
  maxLength?: number;
  value: string | null;
  catalog?: CatalogEntry[];
  digital?: boolean;
  camera?: string | null;
  filmFormat?: string | null;
  inputMode?: React.ComponentProps<"input">["inputMode"];
  boxSpeed?: boolean;
  onChange: (text: string, selection?: Entry) => void;
  action?: React.ReactNode;
  onBlur?: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const history = useContext(HistoryContext);
  const search = useMemo(() => {
    const cameras = digital ? history.digitalCamera : history.filmCamera;
    const saved = (name === "camera" ? cameras ?? history.camera : history[name]) ?? [];
    const recent = saved.filter((s) => {
      if (name === "formatChoice") return true; // A saved pair can be longer than either individual input.
      if (name === "frameSize" && filmFormat) {
        return catalog.some((item) => item.name === s) ||
          history.formatPairs?.some((pair) => pair.filmFormat === filmFormat && pair.frameSize === s);
      }
      return s.length <= maxLength && (!boxSpeed || Number(s) <= 100000);
    });
    return buildEntrySearch(name, recent, catalog, camera);
  }, [history, name, digital, catalog, maxLength, camera, filmFormat, boxSpeed]);

  // Focus from opening a dialog, tabbing or restoring a selection must not
  // open anything. A tap requests history, typing requests a filtered search.
  const [pending, setPending] = useState<Request | null>(null);
  const [request, setRequest] = useState<Request | null>(null);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      setRequest(pending);
      setPending(null);
    }, delay);
    return () => clearTimeout(timer);
  }, [pending]);

  const result = useMemo(() => request && search(request.text, request.full), [request, search]);
  const items = result?.items ?? [];
  const visible = !!result && (result.kind !== "empty" || request?.full);
  const noun = nouns[name];
  const heading = result?.kind === "recent" ? "Recent " + noun : "Matching " + noun;
  const start = offset < items.length ? offset : 0;

  function show(next: Request | null, immediately = false) {
    setOffset(0);
    setPending(immediately ? null : next);
    setRequest(immediately ? next : null);
  }

  function pick(item: Entry) {
    onChange(item.name, item);
    input.current?.focus({ preventScroll: true });
    show(null);
  }

  function movePage(delta: number) {
    input.current?.focus({ preventScroll: true });
    setOffset(start + delta);
  }

  return (
    <div
      className="min-w-0 space-y-1.5"
      data-escape-dismiss={visible || !!pending || undefined}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return;
        composing.current = false;
        show(null);
        onBlur?.();
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || composing.current) return;
        const inInput = event.target === input.current;
        if (event.key === "Escape" && (pending || visible)) {
          event.preventDefault();
          event.stopPropagation();
          input.current?.focus({ preventScroll: true });
          show(null);
        } else if (event.key === "Enter" && inInput && (pending || request)) {
          // Keep custom text unless the user deliberately chooses a suggestion.
          event.preventDefault();
          show(null);
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          if (inInput && !visible) {
            if (boxSpeed || event.key === "ArrowUp") return;
            event.preventDefault();
            show(pending ?? request ?? { text: "" }, true);
            requestAnimationFrame(() => {
              if (document.activeElement === input.current) choices.current?.querySelector("button")?.focus();
            });
            return;
          }
          const buttons = Array.from(choices.current?.querySelectorAll("button") ?? []);
          if (!buttons.length) return;
          event.preventDefault();
          const index = buttons.indexOf(event.target as HTMLButtonElement);
          const next = index + (event.key === "ArrowDown" ? 1 : -1);
          (buttons[next] ?? input.current)?.focus();
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id}>{label}</Label>
        {action}
        {name === "filmStock" && (
          <a
            href="/film-sources"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-text-faint underline-offset-2 hover:text-text hover:underline"
            aria-label="View film catalog sources in a new tab"
          >
            {catalog.length.toLocaleString("en-US")} films ↗
          </a>
        )}
      </div>
      <Input
        ref={input}
        id={id}
        name={name}
        placeholder={placeholder}
        maxLength={maxLength}
        inputMode={inputMode}
        {...(boxSpeed && { type: "number", min: 1, max: 100000 })}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        value={value ?? ""}
        aria-describedby={visible ? id + "-status" : undefined}
        onFocus={(event) => {
          if (name === "formatChoice" || name === "sensorFormat") event.currentTarget.select();
        }}
        onClick={() => {
          if (!composing.current && !pending && !request) show({ text: "" });
        }}
        onCompositionStart={() => { composing.current = true; show(null); }}
        onCompositionEnd={(event) => { composing.current = false; show({ text: event.currentTarget.value }); }}
        onChange={(event) => {
          onChange(event.target.value);
          if (!composing.current) show({ text: event.target.value });
        }}
      />
      {visible && request && result && (
        <div className="space-y-1" onMouseDown={(event) => event.preventDefault()}>
          <div className="flex flex-wrap items-center justify-between gap-x-1 text-xs text-text-muted">
            <span id={id + "-status"} role="status">
              {result.kind === "narrow" ? "Keep typing to narrow the search." :
                result.kind === "empty" ? "No catalog matches" : heading}
            </span>
            {items.length > pageSize && (
              <div className="flex items-center gap-1 tabular-nums">
                <button type="button" aria-label={`Previous ${noun}`} disabled={start === 0}
                  className="grid size-8 place-items-center rounded-md hover:bg-surface-hover disabled:opacity-30"
                  onClick={() => movePage(-pageSize)}><ChevronLeft size={16} /></button>
                {start + 1}–{Math.min(start + pageSize, items.length)} of {items.length}
                <button type="button" aria-label={`Next ${noun}`} disabled={start + pageSize >= items.length}
                  className="grid size-8 place-items-center rounded-md hover:bg-surface-hover disabled:opacity-30"
                  onClick={() => movePage(pageSize)}><ChevronRight size={16} /></button>
              </div>
            )}
            {(result.canSearchAll || request.full) && (
              <button type="button" className="min-h-8 text-accent hover:underline"
                onClick={() => {
                  input.current?.focus({ preventScroll: true });
                  show({ text: request.text, full: !request.full }, true);
                }}>{request.full ? "Back to recent" : "Search catalog"}</button>
            )}
          </div>
          {items.length > 0 && (
            <div className="flex flex-wrap gap-1.5" ref={choices} role="group" aria-label={heading}>
              {items.slice(start, start + pageSize).map((item) => (
                <button
                  key={item.name}
                  type="button"
                  className="flex min-h-9 max-w-full flex-wrap items-center gap-x-2 rounded-2xl border border-line bg-surface-inset px-3 py-2 text-left text-xs text-text [overflow-wrap:anywhere] hover:border-accent-line hover:bg-accent-soft focus-visible:outline-focus"
                  onClick={() => pick(item)}
                >
                  {item.ratio && <span aria-hidden className="shrink-0 rounded-[2px] border border-text-muted"
                    style={{ width: 16, height: Math.max(4, 16 / item.ratio) }} />}
                  <span className="min-w-0">{displayValue(name, item.name)}</span>
                  {item.detail && <span className="text-text-muted">{item.detail}</span>}
                  {item.iso && <span className="font-mono text-[11px] text-text-muted">ISO {item.iso}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
