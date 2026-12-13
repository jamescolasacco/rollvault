"use client";

import * as React from "react";
import { useDialogFocus } from "@/components/ui/useDialogFocus";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { fastTransition, softSpring } from "@/lib/motion";

/**
 * Dialog.
 *
 * Radix supplies what the previous hand-rolled modals were all missing:
 * focus trap, focus restore on close, Escape to dismiss, scroll lock,
 * aria-modal and correct labelling. Framer Motion supplies the entrance,
 * via forceMount + AnimatePresence so exits actually get to play.
 *
 * `title` is required. Radix warns without one and, more to the point, a
 * dialog a screen reader can't name is a dialog it can't announce.
 */

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  /** Hide the title visually but keep it for assistive tech. */
  hideTitle?: boolean;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Suppress the corner close button (Escape and overlay click still work). */
  hideClose?: boolean;
}

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
};

export function Dialog({
  open,
  onOpenChange,
  title,
  hideTitle = false,
  description,
  children,
  footer,
  size = "md",
  className,
  hideClose = false,
}: DialogProps) {
  const focus = useDialogFocus();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <DialogPrimitive.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fastTransition}
                className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm"
              />
            </DialogPrimitive.Overlay>

            <DialogPrimitive.Content
              {...focus}
              onEscapeKeyDown={(event) => {
                // Radix listens during capture, before inline suggestions handle Escape.
                if (event.target instanceof Element && event.target.closest("[data-escape-dismiss]")) {
                  event.preventDefault();
                }
              }}
              asChild
              forceMount
              {...(!description && { "aria-describedby": undefined })}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: 4 }}
                transition={softSpring}
                className={cn(
                  "fixed left-1/2 top-1/2 z-[101] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2",
                  "rounded-xl border border-line bg-surface-overlay shadow-elev-4",
                  "max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] sm:max-h-[calc(100dvh-4rem)]",
                  SIZES[size],
                  className
                )}
              >
                <div className="flex items-start justify-between gap-4 px-4 pt-5 sm:px-6 sm:pt-6">
                  <div className="min-w-0 space-y-1.5">
                    {hideTitle ? (
                      <VisuallyHidden asChild>
                        <DialogPrimitive.Title>{title}</DialogPrimitive.Title>
                      </VisuallyHidden>
                    ) : (
                      <DialogPrimitive.Title className="text-lg font-semibold tracking-tight text-text">
                        {title}
                      </DialogPrimitive.Title>
                    )}
                    {description && (
                      <DialogPrimitive.Description className="text-sm text-text-muted text-pretty">
                        {description}
                      </DialogPrimitive.Description>
                    )}
                  </div>

                  {!hideClose && (
                    <DialogPrimitive.Close
                      aria-label="Close dialog"
                      className="-mr-1 -mt-1 shrink-0 rounded-md p-1.5 text-text-faint transition-colors hover:bg-surface-hover hover:text-text"
                    >
                      <X className="h-4 w-4" />
                    </DialogPrimitive.Close>
                  )}
                </div>

                {children && <div className="p-4 sm:p-6">{children}</div>}

                {footer && (
                  <div className={cn(!children && "mt-5", "flex flex-col-reverse gap-2 border-t border-line px-4 py-4 sm:flex-row sm:px-6 sm:justify-end")}>
                    {footer}
                  </div>
                )}
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

export const DialogClose = DialogPrimitive.Close;
