"use client";

import * as React from "react";
import { MotionConfig } from "framer-motion";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { Toaster } from "@/components/ui/Toast";

/**
 * App-wide client providers.
 *
 * `reducedMotion="user"` is the important line: Framer Motion then strips
 * transform and layout animation for anyone with the OS preference set,
 * without every component having to remember to check. globals.css handles
 * the CSS-driven half of the same guarantee.
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={350} skipDelayDuration={200}>
        {children}
        <Toaster />
      </TooltipProvider>
    </MotionConfig>
  );
}
