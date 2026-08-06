"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { DUR, EASE_OUT, MAX_STAGGER_INDEX } from "@/lib/motion";

/**
 * Entrance animation wrapper.
 *
 * Exists so server components can animate their children without becoming
 * client components themselves — the children are rendered on the server and
 * passed through as an already-built ReactNode.
 *
 * Replaces the `animate-in fade-in slide-in-from-bottom-8` classes used in 25
 * places across the app. Those came from tailwindcss-animate, which was never
 * a dependency, so every one of them was a no-op.
 */
export function Reveal({
  children,
  index = 0,
  delay = 0,
  step = 0.04,
  y = 12,
  className,
  as: Component = motion.div,
}: {
  children: React.ReactNode;
  /** Position in a list — used to stagger, capped so long lists don't crawl. */
  index?: number;
  delay?: number;
  step?: number;
  y?: number;
  className?: string;
  as?: typeof motion.div;
}) {
  const reduced = useReducedMotion();

  return (
    <Component
      // Marks the element for the <noscript> rule in app/layout.tsx. Framer
      // Motion server-renders `initial` as inline style, so without that
      // fallback a failed or disabled bundle would leave every revealed
      // element permanently at opacity 0 — an empty-looking page.
      data-reveal=""
      initial={{ opacity: 0, y: reduced ? 0 : y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: DUR.slow,
        ease: EASE_OUT,
        delay: delay + Math.min(index, MAX_STAGGER_INDEX) * step,
      }}
      className={className}
    >
      {children}
    </Component>
  );
}
