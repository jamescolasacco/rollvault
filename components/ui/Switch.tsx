"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cn } from "@/lib/cn";

/**
 * Replaces the raw checkboxes used for visibility toggles. Rendered as a
 * labelled row so the description is part of the hit target rather than
 * decoration beside it.
 */
export function SwitchField({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  className,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = React.useId();
  const descId = description ? `${id}-desc` : undefined;

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 rounded-lg border border-line bg-surface-inset p-3.5",
        "transition-colors duration-[--dur-fast]",
        disabled ? "opacity-60" : "hover:border-line-strong",
        className
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <label
          htmlFor={id}
          className={cn(
            "block text-sm font-medium text-text",
            !disabled && "cursor-pointer"
          )}
        >
          {label}
        </label>
        {description && (
          <p id={descId} className="text-xs text-text-faint text-pretty">
            {description}
          </p>
        )}
      </div>

      <SwitchPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={descId}
        className={cn(
          "relative mt-0.5 h-6 w-11 shrink-0 rounded-full border border-line",
          "transition-colors duration-[--dur-base]",
          "data-[state=checked]:border-accent-line data-[state=checked]:bg-accent",
          "data-[state=unchecked]:bg-surface-active",
          "disabled:cursor-not-allowed"
        )}
      >
        <SwitchPrimitive.Thumb
          className={cn(
            "block h-4 w-4 translate-x-1 rounded-full bg-text shadow-elev-1",
            "transition-transform duration-[--dur-base] ease-[cubic-bezier(0.16,1,0.3,1)]",
            "data-[state=checked]:translate-x-6 data-[state=checked]:bg-accent-fg"
          )}
        />
      </SwitchPrimitive.Root>
    </div>
  );
}
