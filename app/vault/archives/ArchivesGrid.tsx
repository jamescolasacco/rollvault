"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { GridToolbar } from "@/components/vault/GridToolbar";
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
          return a.title.localeCompare(b.title, "en", { numeric: true, sensitivity: "base" });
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
      <GridToolbar
        kind="archives"
        query={query}
        onQuery={setQuery}
        sortBy={sortBy}
        onSort={(value) => setSortBy(value as SortKey)}
        options={SORT_OPTIONS}
        ascending={ascending}
        onDirection={setAscending}
        results={visible.length}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching archives"
          description={`Nothing matches “${query.trim()}”.`}
          action={<Button size="sm" onClick={() => setQuery("")}>Clear search</Button>}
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
