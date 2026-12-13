"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { GridToolbar } from "@/components/vault/GridToolbar";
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
          [roll.title, roll.description, roll.filmStock, roll.camera, roll.lens, roll.lab, roll.iso && `ISO ${roll.iso}`]
            .filter(Boolean)
            .some((field) => String(field).toLowerCase().includes(needle))
        )
      : initialRolls;

    const time = (value: string | Date | null) =>
      value ? new Date(value).getTime() : 0;

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "title":
          return a.title.localeCompare(b.title, "en", { numeric: true, sensitivity: "base" });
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
      <GridToolbar
        kind="rolls"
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
          title="No matching rolls"
          description={`Nothing matches “${query.trim()}”. Try a film stock, camera or part of a title.`}
          action={<Button size="sm" onClick={() => setQuery("")}>Clear search</Button>}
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
