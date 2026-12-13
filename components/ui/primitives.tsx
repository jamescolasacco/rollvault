import * as React from "react";
import { cn } from "@/lib/cn";

/* -------------------------------------------------------------------------
   Small presentational primitives. Server-safe — no "use client" — so they
   can be used inside RSC pages without dragging them across the boundary.
   ------------------------------------------------------------------------- */

export function Card({
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-line bg-surface-raised shadow-elev-1",
        interactive &&
          "transition-colors duration-(--dur-base) hover:border-line-strong",
        className
      )}
      {...props}
    />
  );
}

export function Badge({
  className,
  tone = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  tone?: "neutral" | "accent" | "pin" | "positive" | "caution" | "critical";
}) {
  const tones = {
    neutral: "bg-surface-hover text-text-muted border-line",
    accent: "bg-accent-soft text-accent border-accent-line",
    pin: "bg-pin-soft text-pin border-pin/30",
    positive: "bg-positive-soft text-positive border-positive/30",
    caution: "bg-caution-soft text-caution border-caution/30",
    critical: "bg-critical-soft text-critical border-critical/30",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5",
        "font-mono text-[11px] uppercase tracking-[0.12em]",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("skeleton", className)} aria-hidden {...props} />;
}

export function Separator({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-line", className)} role="none" />;
}

/**
 * Empty states carry the workshop's voice ("No rolls developed yet") and,
 * where there's an obvious next step, the action to take it. An empty state
 * without an action is a dead end.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-line",
        "bg-surface-raised/30 px-4 py-10 text-center [overflow-wrap:anywhere] sm:px-6 sm:py-16",
        className
      )}
    >
      {Icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface-hover">
          <Icon className="h-5 w-5 text-text-faint" />
        </div>
      )}
      <p className="label-mono text-text-subtle">{title}</p>
      {description && (
        <p className="mt-3 max-w-sm text-sm text-text-faint text-pretty">
          {description}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Section heading used across vault surfaces. */
export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-text">
          {title}
        </h2>
        {description && (
          <p className="text-sm text-text-muted">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
