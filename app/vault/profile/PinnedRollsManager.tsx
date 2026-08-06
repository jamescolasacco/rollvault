"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Pin, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { imageSrc } from "@/lib/imageUrl";
import { transition } from "@/lib/motion";
import { Tooltip } from "@/components/ui/Tooltip";
import { toast } from "@/components/ui/Toast";

export const MAX_PINS = 3;

export interface PinnableRoll {
  id: string;
  title: string;
  pinOrder: number | null;
  coverImage: string | null;
  showOnProfile: boolean;
  photos: { url: string; thumbUrl: string | null; blurDataUrl: string | null }[];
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
  const [rolls, setRolls] = React.useState(initialRolls);

  const pinned = React.useMemo(
    () =>
      rolls
        .filter((roll) => roll.pinOrder !== null)
        .sort((a, b) => (a.pinOrder ?? 0) - (b.pinOrder ?? 0)),
    [rolls]
  );

  const pinnable = rolls.filter(
    (roll) => roll.pinOrder === null && roll.showOnProfile
  );

  const persist = async (next: PinnableRoll[], previous: PinnableRoll[]) => {
    setRolls(next);
    try {
      const res = await fetch("/api/user/pinned", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: next.map((roll) => ({ id: roll.id, pinOrder: roll.pinOrder })),
        }),
      });
      if (!res.ok) throw new Error((await res.text()) || "Couldn't save pins.");
      router.refresh();
    } catch (err) {
      setRolls(previous);
      toast.error(err instanceof Error ? err.message : "Couldn't save pins.");
    }
  };

  /** Renumber pins to 1..n so the server's uniqueness check always passes. */
  const withOrder = (ordered: PinnableRoll[], rest: PinnableRoll[]) => [
    ...ordered.map((roll, i) => ({ ...roll, pinOrder: i + 1 })),
    ...rest,
  ];

  const unpin = (id: string) => {
    const previous = rolls;
    const nextPinned = pinned.filter((roll) => roll.id !== id);
    const rest = rolls
      .filter((roll) => roll.pinOrder === null || roll.id === id)
      .map((roll) => (roll.id === id ? { ...roll, pinOrder: null } : roll));
    void persist(withOrder(nextPinned, rest), previous);
  };

  const pin = (id: string) => {
    if (pinned.length >= MAX_PINS) {
      toast.error(`You can pin up to ${MAX_PINS} rolls`, {
        description: "Unpin one to make room.",
      });
      return;
    }
    const previous = rolls;
    const target = rolls.find((roll) => roll.id === id);
    if (!target) return;

    const nextPinned = [...pinned, target];
    const rest = rolls.filter(
      (roll) => roll.pinOrder === null && roll.id !== id
    );
    void persist(withOrder(nextPinned, rest), previous);
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= pinned.length) return;

    const previous = rolls;
    const nextPinned = [...pinned];
    [nextPinned[index], nextPinned[target]] = [
      nextPinned[target],
      nextPinned[index],
    ];
    const rest = rolls.filter((roll) => roll.pinOrder === null);
    void persist(withOrder(nextPinned, rest), previous);
  };

  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface-raised p-6">
      <div>
        <h2 className="font-semibold tracking-tight">Pinned rolls</h2>
        <p className="mt-1 text-sm text-text-muted">
          Up to {MAX_PINS} rolls, shown first on your public profile.
        </p>
      </div>

      {pinned.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-text-faint">
          Nothing pinned yet.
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
                  className="flex items-center gap-3 rounded-lg border border-pin/25 bg-pin-soft p-2.5"
                >
                  <span className="w-4 shrink-0 text-center font-mono text-[11px] text-pin tabular-nums">
                    {index + 1}
                  </span>

                  <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded bg-surface-inset">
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
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      label={`Move ${roll.title} down`}
                      tooltip="Move down"
                      disabled={index === pinned.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      label={`Unpin ${roll.title}`}
                      tooltip="Unpin"
                      onClick={() => unpin(roll.id)}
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
          <div className="flex flex-wrap gap-2">
            {pinnable.slice(0, 12).map((roll) => (
              <button
                key={roll.id}
                type="button"
                onClick={() => pin(roll.id)}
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
          "rounded p-1.5 text-text-muted transition-colors",
          "hover:bg-surface-hover hover:text-text",
          "disabled:pointer-events-none disabled:opacity-30"
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}
