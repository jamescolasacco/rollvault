"use client";

import * as React from "react";
import { ArrowUpDown, Search } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { Tooltip } from "@/components/ui/Tooltip";
import { EmptyState } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/Reveal";
import { VaultRollCard, type VaultRoll } from "@/components/vault/VaultCards";

type SortKey = "updatedAt" | "dateDeveloped" | "title" | "frames";

interface Roll extends VaultRoll {
  updatedAt: string | Date;
  createdAt: string | Date;
  dateDeveloped: string | Date | null;
}

const SORT_OPTIONS = [
  { value: "updatedAt", label: "Last edited" },
  { value: "dateDeveloped", label: "Date developed" },
  { value: "title", label: "Alphabetical" },
  { value: "frames", label: "Frame count" },
];

export default function RollsGrid({ initialRolls }: { initialRolls: Roll[] }) {
  const [query, setQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortKey>("updatedAt");
  const [ascending, setAscending] = React.useState(false);

  const visible = React.useMemo(() => {
    const needle = query.trim().toLowerCase();

    // Film metadata is searchable too — "portra" or "AE-1" is often how you
    // remember a roll, and it previously matched nothing.
    const filtered = needle
      ? initialRolls.filter((roll) =>
          [roll.title, roll.description, roll.filmStock, roll.camera, roll.lens, roll.lab]
            .filter(Boolean)
            .some((field) => String(field).toLowerCase().includes(needle))
        )
      : initialRolls;

    const time = (value: string | Date | null) =>
      value ? new Date(value).getTime() : 0;

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "title":
          return a.title.localeCompare(b.title);
        case "frames":
          return a._count.photos - b._count.photos;
        case "dateDeveloped":
          return (
            (time(a.dateDeveloped) || time(a.createdAt)) -
            (time(b.dateDeveloped) || time(b.createdAt))
          );
        default:
          return time(a.updatedAt) - time(b.updatedAt);
      }
    });

    return ascending ? sorted : sorted.reverse();
  }, [initialRolls, query, sortBy, ascending]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-faint" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by title, film stock, camera…"
            aria-label="Search rolls"
            className="h-10 w-full rounded-md border border-line bg-surface-inset pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-faint hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={sortBy}
            onValueChange={(value) => setSortBy(value as SortKey)}
            options={SORT_OPTIONS}
            ariaLabel="Sort rolls by"
            className="flex-1 sm:flex-none"
          />
          <Tooltip content={ascending ? "Ascending" : "Descending"}>
            <button
              type="button"
              onClick={() => setAscending((value) => !value)}
              aria-label={`Sort ${ascending ? "descending" : "ascending"}`}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line text-text-muted transition-colors hover:border-line-strong hover:text-text"
            >
              <ArrowUpDown
                className={`h-4 w-4 transition-transform duration-[--dur-base] ${
                  ascending ? "rotate-180" : ""
                }`}
              />
            </button>
          </Tooltip>
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching rolls"
          description={`Nothing matches “${query}”. Try a film stock, camera or part of a title.`}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {visible.map((roll, i) => (
            <Reveal key={roll.id} index={i}>
              <VaultRollCard roll={roll} priority={i < 4} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
