"use client";

import * as React from "react";
import { ArrowUpDown, Search } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { Tooltip } from "@/components/ui/Tooltip";
import { EmptyState } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/Reveal";
import { VaultArchiveCard, type VaultArchive } from "@/components/vault/VaultCards";

type SortKey = "updatedAt" | "title" | "rolls";

interface Archive extends VaultArchive {
  updatedAt: string | Date;
}

const SORT_OPTIONS = [
  { value: "updatedAt", label: "Last edited" },
  { value: "title", label: "Alphabetical" },
  { value: "rolls", label: "Roll count" },
];

export default function ArchivesGrid({
  initialArchives,
}: {
  initialArchives: Archive[];
}) {
  const [query, setQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<SortKey>("updatedAt");
  const [ascending, setAscending] = React.useState(false);

  const visible = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? initialArchives.filter((archive) =>
          [archive.title, archive.description]
            .filter(Boolean)
            .some((field) => String(field).toLowerCase().includes(needle))
        )
      : initialArchives;

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "title":
          return a.title.localeCompare(b.title);
        case "rolls":
          return a.rolls.length - b.rolls.length;
        default:
          return (
            new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()
          );
      }
    });

    return ascending ? sorted : sorted.reverse();
  }, [initialArchives, query, sortBy, ascending]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-faint" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search archives…"
            aria-label="Search archives"
            className="h-10 w-full rounded-md border border-line bg-surface-inset pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-faint hover:border-line-strong focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2"
          />
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={sortBy}
            onValueChange={(value) => setSortBy(value as SortKey)}
            options={SORT_OPTIONS}
            ariaLabel="Sort archives by"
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
          title="No matching archives"
          description={`Nothing matches “${query}”.`}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((archive, i) => (
            <Reveal key={archive.id} index={i}>
              <VaultArchiveCard archive={archive} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
