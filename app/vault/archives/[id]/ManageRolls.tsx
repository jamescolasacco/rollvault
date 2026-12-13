"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ListChecks, Plus } from "lucide-react";
import type { FilmMetaFields } from "@/components/gallery/FilmMeta";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Field";
import { toast } from "@/components/ui/Toast";
import { matchesRollSearch } from "@/lib/metadataSearch";

type Choice = FilmMetaFields & {
  id: string;
  title: string;
  shared: boolean;
  _count: { photos: number };
};

export function ManageRolls({
  archiveId,
  listed,
  rolls,
  includedIds,
}: {
  archiveId: string;
  listed: boolean;
  rolls: Choice[];
  includedIds: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [changes, setChanges] = React.useState(new Set<string>());
  const [saving, setSaving] = React.useState(false);
  const [refreshing, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);
  const included = React.useMemo(() => new Set(includedIds), [includedIds]);
  const addRollIds = [...changes].filter((id) => !included.has(id));
  const removeRollIds = [...changes].filter((id) => included.has(id));
  const count = included.size + addRollIds.length - removeRollIds.length;
  const needle = query.trim();
  const visible = React.useMemo(() => {
    return rolls
      .filter((roll) => !needle || matchesRollSearch(roll, needle))
      .sort((a, b) => Number(included.has(b.id)) - Number(included.has(a.id)));
  }, [rolls, needle, included]);

  const save = async () => {
    if (saving || !changes.size) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/archives/${archiveId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addRollIds, removeRollIds, previousVisibility: listed }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Couldn't update the rolls. Try again.");
        return;
      }
      setOpen(false);
      toast.success("Archive updated");
      startTransition(() => router.refresh());
    } catch {
      setError("Couldn't update the rolls. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button
        size="sm"
        variant={included.size ? "secondary" : "primary"}
        disabled={refreshing}
        onClick={() => {
          setQuery("");
          setChanges(new Set());
          setError(null);
          setOpen(true);
        }}
      >
        {included.size ? <ListChecks className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {included.size ? "Manage rolls" : "Add rolls"}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => !saving && setOpen(next)}
        title="Choose rolls"
        description={listed
          ? "Only rolls visible on your profile appear on the shared page. Removing a roll keeps it in your vault."
          : "Rolls in this archive are hidden from your profile and unpinned. Removing them may put them back on your profile."}
        footer={
          <>
            <Button disabled={saving} onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="primary" disabled={!changes.size} loading={saving} onClick={save}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Input
            type="search"
            aria-label="Search rolls by title, film stock, format, frame size, camera, lens, ISO or lab"
            placeholder="Title, film, format, camera, ISO…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="max-h-[40dvh] divide-y divide-line overflow-y-auto overscroll-contain rounded-lg border border-line">
            {!visible.length && <p className="px-3 py-6 text-center text-sm text-text-muted">No matching rolls.</p>}
            {visible.map((roll) => (
              <label key={roll.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-surface-hover">
                <input
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-accent"
                  disabled={saving}
                  checked={included.has(roll.id) !== changes.has(roll.id)}
                  onChange={() => {
                    const next = new Set(changes);
                    if (next.has(roll.id)) next.delete(roll.id);
                    else next.add(roll.id);
                    setChanges(next);
                    setError(null);
                  }}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium [overflow-wrap:anywhere]">{roll.title}</span>
                  <span className="block text-xs text-text-muted [overflow-wrap:anywhere]">
                    {roll.filmStock && `${roll.filmStock} · `}
                    {roll.filmFormat && `${roll.filmFormat} · `}
                    {roll.frameSize && `${roll.frameSize} · `}
                    {roll.camera && `${roll.camera} · `}
                    {needle && roll.lens && `${roll.lens} · `}
                    {needle && roll.iso && `ISO ${roll.iso} · `}
                    {needle && roll.lab && `${roll.lab} · `}
                    {roll._count.photos} {roll._count.photos === 1 ? "frame" : "frames"}
                    {!roll.shared && " · Hidden on shared page"}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p role="status" className="text-xs text-text-muted">
            {needle && `${visible.length} ${visible.length === 1 ? "match" : "matches"} · `}
            {count} of {rolls.length} selected
          </p>
          {error && <p role="alert" className="text-sm text-critical">{error}</p>}
        </div>
      </Dialog>
    </>
  );
}
