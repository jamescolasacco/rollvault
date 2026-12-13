"use client";

import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { Select, type SelectOption } from "@/components/ui/Select";
import { Tooltip } from "@/components/ui/Tooltip";
import { Input } from "@/components/ui/Field";

export function GridToolbar({
  kind, query, onQuery, sortBy, onSort, options, ascending, onDirection, results,
}: {
  kind: "rolls" | "archives";
  query: string;
  onQuery: (value: string) => void;
  sortBy: string;
  onSort: (value: string) => void;
  options: SelectOption[];
  ascending: boolean;
  onDirection: (ascending: boolean) => void;
  results: number;
}) {
  const direction = ascending ? "Sort descending" : "Sort ascending";
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-faint" />
        <Input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={kind === "rolls" ? "Title, film, format, camera, ISO…" : "Search archives…"}
          aria-label={`Search ${kind}`}
          className="pl-9"
        />
        <span role="status" className="sr-only">
          {query.trim() && `${results} ${results === 1 ? "result" : "results"}`}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Select
          value={sortBy}
          onValueChange={(value) => {
            onSort(value);
            onDirection(value === "title");
          }}
          options={options}
          ariaLabel={`Sort ${kind} by`}
          className="flex-1 sm:flex-none"
        />
        <Tooltip content={direction}>
          <button
            type="button"
            onClick={() => onDirection(!ascending)}
            aria-label={direction}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-line text-text-muted transition-colors hover:border-line-strong hover:text-text"
          >
            {ascending ? <ArrowUp size={16} /> : <ArrowDown size={16} />}
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
