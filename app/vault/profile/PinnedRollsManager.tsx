"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Pin, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { transition } from "@/lib/motion";
import { Input } from "@/components/ui/Field";
import { Tooltip } from "@/components/ui/Tooltip";
import { toast } from "@/components/ui/Toast";

import { MAX_PINNED_ROLLS as MAX_PINS } from "@/lib/rollPins";

export interface PinnableRoll {
  id: string;
  title: string;
  pinOrder: number | null;
  coverImage: string | null;
  photos: { url: string; thumbUrl: string | null }[];
}

/**
 * Pinned rolls.
 *
 * Pins are what appear first on the public profile, so ordering them is a
 * real editorial decision. The list reorders optimistically and reconciles
 * against the server, reverting on failure.
 */
export default function PinnedRollsManager({
  initialRolls,
}: {
  initialRolls: PinnableRoll[];
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [query, setQuery] = React.useState("");
  // The server sends only effectively listed rolls, ordered by pin position.
  const [pinned, setPinned] = React.useOptimistic(
    initialRolls.filter((roll) => roll.pinOrder !== null).slice(0, MAX_PINS)
  );
  const pinnable = initialRolls.filter((roll) => !pinned.some((pin) => pin.id === roll.id));
  const matches = pinnable.filter((roll) => roll.title.toLowerCase().includes(query.trim().toLowerCase()));

  const persist = (next: PinnableRoll[]) => {
    if (pending) return;
    const updates = [
      ...next.map((roll, i) => ({ id: roll.id, pinOrder: i + 1 })),
      ...pinned.filter((roll) => !next.includes(roll)).map((roll) => ({ id: roll.id, pinOrder: null })),
    ];
    startTransition(async () => {
      setPinned(next);
      try {
        const res = await fetch("/api/user/pinned", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ updates, previousPins: pinned.map((roll) => roll.id) }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          toast.error(data.error || "Couldn't save pins.");
        } else {
          setQuery("");
        }
      } catch {
        toast.error("Couldn't save pins. Check your connection and try again.");
      } finally {
        startTransition(() => router.refresh());
      }
    });
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= pinned.length) return;
    const next = [...pinned];
    [next[index], next[target]] = [next[target], next[index]];
    persist(next);
  };

  return (
    <div aria-busy={pending} className="space-y-4 rounded-xl border border-line bg-surface-raised p-4 sm:p-6">
      <div>
        <h2 className="font-semibold tracking-tight">Pinned rolls</h2>
        <p className="mt-1 text-sm text-text-muted">
          Up to {MAX_PINS} rolls, shown first on your public profile.
        </p>
      </div>

      {pinned.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-text-faint">
          {pinnable.length ? "Nothing pinned yet." : "Only rolls visible on your public profile can be pinned."}
        </p>
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {pinned.map((roll, index) => {
              const cover =
                roll.coverImage ||
                (roll.photos[0] ? imageSrc(roll.photos[0], "thumb") : null);

              return (
                <motion.li
                  key={roll.id}
                  layout
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={transition}
                  className="flex items-center gap-1.5 rounded-lg border border-pin/25 bg-pin-soft p-2.5"
                >
                  <span className="w-4 shrink-0 text-center font-mono text-[11px] text-pin tabular-nums">
                    {index + 1}
                  </span>

                  <div className="relative mr-1 hidden h-10 w-14 shrink-0 overflow-hidden rounded bg-surface-inset min-[430px]:block">
                    {cover && (
                      <Image
                        src={cover}
                        alt=""
                        fill
                        sizes="56px"
                        className="object-cover"
                      />
                    )}
                  </div>

                  <span className="min-w-0 flex-1 truncate text-sm text-text">
                    {roll.title}
                  </span>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <IconButton
                      label={`Move ${roll.title} up`}
                      tooltip="Move up"
                      disabled={pending || index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      label={`Move ${roll.title} down`}
                      tooltip="Move down"
                      disabled={pending || index === pinned.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      label={`Unpin ${roll.title}`}
                      tooltip="Unpin"
                      disabled={pending}
                      onClick={() => persist(pinned.filter((pin) => pin.id !== roll.id))}
                    >
                      <X className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      {pinned.length < MAX_PINS && pinnable.length > 0 && (
        <div className="space-y-2 border-t border-line pt-4">
          <p className="label-mono">Add a pin</p>
          {(pinnable.length > 12 || query) && (
            <Input
              type="search"
              aria-label="Find a roll to pin"
              placeholder="Find a roll…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          )}
          <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto p-1">
            {!matches.length && <p className="text-sm text-text-muted">No matching rolls.</p>}
            {matches.map((roll) => (
              <button
                key={roll.id}
                type="button"
                disabled={pending}
                onClick={() => persist([...pinned, roll])}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-xs text-text-muted transition-colors hover:border-line-strong hover:text-text"
              >
                <Pin className="h-3 w-3" />
                <span className="max-w-40 truncate">{roll.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function IconButton({
  label,
  tooltip,
  disabled,
  onClick,
  children,
}: {
  label: string;
  tooltip: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip content={tooltip}>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          "rounded p-2.5 text-text-muted transition-colors",
          "hover:bg-surface-hover hover:text-text",
          "disabled:pointer-events-none disabled:opacity-30"
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}
