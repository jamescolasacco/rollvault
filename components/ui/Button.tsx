"use client";

import Link from "next/link";
import * as React from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { fastTransition } from "@/lib/motion";

/**
 * The primary variant paints with --accent, which is safelight red on
 * workshop surfaces and collapses to neutral inside [data-surface="gallery"].
 * A primary button therefore stops being red the moment it sits next to
 * photographs, without any component-level branching.
 */
type Variant = "primary" | "secondary" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-accent text-accent-fg hover:bg-accent-hover active:bg-accent-active shadow-elev-1",
  secondary:
    "border border-line bg-transparent text-text hover:bg-surface-hover hover:border-line-strong",
  ghost: "bg-transparent text-text-muted hover:bg-surface-hover hover:text-text",
  danger:
    "border border-critical/30 bg-critical-soft text-critical hover:bg-critical/20 hover:border-critical/50",
  subtle: "bg-surface-hover text-text hover:bg-surface-active",
};

const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-md",
  md: "h-10 px-4 text-sm gap-2 rounded-md",
  lg: "h-12 px-6 text-base gap-2.5 rounded-lg",
  icon: "h-10 w-10 rounded-md",
  "icon-sm": "h-8 w-8 rounded-md",
};

export interface ButtonProps
  extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  /** Renders the button at full width of its container. */
  block?: boolean;
  children?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "secondary",
      size = "md",
      loading = false,
      block = false,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <motion.button
        ref={ref}
        disabled={isDisabled}
        // Scale is deliberately tiny. A button that visibly shrinks reads as
        // a toy; 2% is felt more than seen, which is the point.
        whileHover={isDisabled ? undefined : { scale: 1.015 }}
        whileTap={isDisabled ? undefined : { scale: 0.98 }}
        transition={fastTransition}
        className={buttonStyle(variant, size, block, className)}
        {...props}
      >
        {loading && (
          <Loader2
            className={cn(
              "animate-spin",
              size === "icon" || size === "icon-sm" ? "h-4 w-4" : "-ml-0.5 h-4 w-4"
            )}
          />
        )}
        {children}
      </motion.button>
    );
  }
);

Button.displayName = "Button";

function buttonStyle(variant: Variant, size: Size, block?: boolean, className?: string) {
  return cn(
    "relative inline-flex items-center justify-center whitespace-nowrap font-medium",
    "transition-colors duration-[--dur-fast]",
    "disabled:pointer-events-none disabled:opacity-45",
    "select-none",
    VARIANTS[variant],
    SIZES[size],
    block && "w-full",
    className
  );
}

export function ButtonLink({ variant = "secondary", size = "md", className, ...props }: React.ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link {...props} className={buttonStyle(variant, size, false, className)} />;
}
