"use client";

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Replaces the bare <select> elements in RollsGrid and ArchivesGrid, whose
 * dropdown lists were rendered by the OS and so ignored the app's theme
 * entirely — a light popup on a near-black page.
 */

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  value,
  onValueChange,
  options,
  ariaLabel,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  className?: string;
}) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          "inline-flex h-10 items-center justify-between gap-2 rounded-md",
          "border border-line bg-surface-inset px-3 text-sm text-text",
          "transition-colors duration-(--dur-fast) hover:border-line-strong",
          "data-[placeholder]:text-text-faint",
          className
        )}
      >
        <SelectPrimitive.Value />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="h-4 w-4 shrink-0 text-text-faint transition-transform duration-(--dur-fast)" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className={cn(
            "rv-popper z-[120] min-w-[var(--radix-select-trigger-width)] overflow-hidden",
            "max-h-[var(--radix-select-content-available-height)] max-w-[var(--radix-select-content-available-width)] [overflow-wrap:anywhere]",
            "rounded-lg border border-line bg-surface-overlay p-1 shadow-elev-3"
          )}
        >
          <SelectPrimitive.Viewport className="popup-scroll">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className={cn(
                  "relative flex cursor-pointer select-none items-center gap-2 rounded-md",
                  "py-2 pl-2 pr-8 text-sm text-text-muted outline-none",
                  "data-[highlighted]:bg-surface-hover data-[highlighted]:text-text",
                  "data-[state=checked]:text-text"
                )}
              >
                <SelectPrimitive.ItemText>
                  {option.label}
                </SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2">
                  <Check className="h-3.5 w-3.5 text-accent" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
