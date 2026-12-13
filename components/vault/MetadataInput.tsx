"use client";

import { useContext, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, History } from "lucide-react";
import { Input, Label } from "@/components/ui/Field";
import { HistoryContext } from "./MetadataHistory";
import { buildSuggestions, type CatalogEntry, type SuggestionField } from "@/lib/metadataSearch";
import { cn } from "@/lib/cn";

const PAGE_SIZE = 20;

// Only build an index once someone starts using this field.
function lazySuggestions(...args: Parameters<typeof buildSuggestions>) {
  let match: ReturnType<typeof buildSuggestions> | undefined;
  return (query: string) => (match ??= buildSuggestions(...args))(query);
}

export function MetadataInput({
  name, label, placeholder, value, catalog, onChange, action, onBlur, maxLength = 80,
}: {
  name: SuggestionField | "formatChoice";
  label: string;
  placeholder: string;
  maxLength?: number;
  value: string | null;
  catalog: CatalogEntry[];
  onChange: (text: string, selection?: CatalogEntry) => void;
  action?: React.ReactNode;
  onBlur?: () => void;
}) {
  const id = useId();
  const listId = id + "-list";
  const anchor = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const history = useContext(HistoryContext);
  const search = useMemo(() => {
    const recent = name === "formatChoice" ? [] : history[name] ?? [];
    const compatible = name === "frameSize" ? recent.filter((s) => catalog.some((v) => v.name === s)) : recent;
    return lazySuggestions(catalog, compatible, name);
  }, [catalog, history, name]);
  const hasMenu = catalog.length > 0 || (name !== "frameSize" && name !== "formatChoice" && history[name]?.length > 0);
  const [open, setOpen] = useState(false);
  const [browse, setBrowse] = useState(false);
  const [active, setActive] = useState(-1);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const query = browse ? "" : value ?? "";
  const options = useMemo(() => open ? search(query) : [], [open, search, query]);
  const expanded = open && options.length > 0;

  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [query]);

  function toggle(next: boolean) {
    setOpen(next);
    setBrowse(false);
    setActive(-1);
    setLimit(PAGE_SIZE);
  }

  function select(option: CatalogEntry) {
    onChange(option.name, option);
    input.current?.focus({ preventScroll: true });
    toggle(false);
  }

  return (
    <div className="min-w-0 space-y-1.5">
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
      <Popover.Root open={expanded} onOpenChange={toggle}>
        <Popover.Anchor asChild>
          <div ref={anchor} className="relative">
            <Input
              ref={input}
              id={id}
              name={name}
              placeholder={placeholder}
              maxLength={maxLength}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="pr-10"
              role={hasMenu ? "combobox" : undefined}
              aria-autocomplete={hasMenu ? "list" : undefined}
              aria-expanded={hasMenu ? expanded : undefined}
              aria-controls={expanded ? listId : undefined}
              aria-activedescendant={options[active] ? listId + active : undefined}
              value={value ?? ""}
              onBlur={onBlur}
              onFocus={(event) => {
                toggle(true);
                if (name === "formatChoice" || name === "sensorFormat") {
                  event.currentTarget.select();
                  setBrowse(true);
                }
              }}
              onClick={() => { if (!open) toggle(true); }}
              onChange={(event) => {
                onChange(event.target.value);
                toggle(true);
              }}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing) return;
                if (event.key === "Tab") return toggle(false);
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  const count = open ? options.length : search(value ?? "").length;
                  if (!count) return;
                  event.preventDefault();
                  const down = event.key === "ArrowDown";
                  // Stay within the loaded page when moving up from the top.
                  // Wrapping to the very end would mount thousands of rows.
                  const next = down ? Math.min(active + 1, count - 1) : Math.max(0, active - 1);
                  setOpen(true);
                  if (next >= limit) setLimit(next + PAGE_SIZE);
                  setActive(next);
                  requestAnimationFrame(() => {
                    document.getElementById(listId + next)?.scrollIntoView({ block: "nearest" });
                  });
                } else if (event.key === "Enter" && open) {
                  // Preserve a custom entry unless the user highlighted a result.
                  event.preventDefault();
                  if (options[active]) select(options[active]);
                  else toggle(false);
                }
              }}
            />
            {hasMenu && <button
              type="button"
              tabIndex={-1}
              aria-label={`${expanded ? "Hide" : "Show"} ${label.toLowerCase()} suggestions`}
              className="absolute inset-y-0 right-0 grid w-10 place-items-center text-text-faint hover:text-text"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                input.current?.focus();
                toggle(!expanded);
                setBrowse(!expanded);
              }}
            >
              <ChevronDown size={15} className={cn("transition-transform", expanded && "rotate-180")} />
            </button>}
          </div>
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            ref={list}
            role="listbox"
            id={listId}
            aria-label={label}
            align="start"
            sideOffset={5}
            collisionPadding={12}
            hideWhenDetached
            onScroll={(event) => {
              const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
              if (limit < options.length && scrollHeight - scrollTop - clientHeight < 120) {
                setLimit(limit + PAGE_SIZE);
              }
            }}
            onOpenAutoFocus={(event) => event.preventDefault()}
            onCloseAutoFocus={(event) => event.preventDefault()}
            onInteractOutside={(event) => {
              if (anchor.current?.contains(event.target as Node)) event.preventDefault();
            }}
            className="z-[120] w-[var(--radix-popover-trigger-width)] max-h-[min(16rem,var(--radix-popover-content-available-height))] overflow-y-auto overscroll-contain rounded-lg border border-line-strong bg-surface-overlay p-1 shadow-elev-4"
          >
            {options.slice(0, limit).map((item, i) => (
              <div
                key={item.name}
                role="option"
                id={listId + i}
                aria-selected={active === i}
                aria-posinset={i + 1}
                aria-setsize={options.length}
                onMouseDown={(event) => event.preventDefault()}
                onPointerMove={(event) => {
                  if (event.pointerType === "mouse") setActive(i);
                }}
                onClick={() => select(item)}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm sm:min-h-10",
                  active === i && "bg-surface-active"
                )}
              >
                {item.ratio && (
                  <span className="grid size-6 shrink-0 place-items-center" aria-hidden>
                    <span className="rounded-[2px] border border-text-muted bg-surface-active"
                      style={{ width: 22, height: Math.max(5, 22 / item.ratio) }} />
                  </span>
                )}
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{item.name}</span>
                {item.recent && <History size={14} className="shrink-0 text-text-faint" aria-label="Recently used" />}
                {item.detail && <span className="max-w-[42%] text-right text-xs text-text-muted">{item.detail}</span>}
                {item.iso && <span className="shrink-0 font-mono text-[11px] text-text-muted">ISO {item.iso}</span>}
              </div>
            ))}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
