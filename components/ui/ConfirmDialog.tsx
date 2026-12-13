"use client";

import * as React from "react";
import { useDialogFocus } from "@/components/ui/useDialogFocus";
import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/cn";
import { fastTransition, softSpring } from "@/lib/motion";
import { Button } from "./Button";

/**
 * Confirmation for destructive actions, replacing window.confirm.
 *
 * Two deliberate choices:
 *  - The consequence line is a required prop, not optional. The old
 *    window.confirm strings were the only place the app explained that
 *    deleting a roll destroys its photos; that explanation shouldn't be
 *    something a caller can forget.
 *  - Uses Radix AlertDialog rather than Dialog, so focus lands on the
 *    cancel action and the overlay is not click-to-dismiss. Destroying
 *    data should not be one stray click away.
 */

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** What actually happens, in plain language. Required on purpose. */
  consequence: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void | Promise<void>;
  tone?: "critical" | "default";
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  consequence,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  tone = "critical",
}: ConfirmDialogProps) {
  const focus = useDialogFocus();
  const [busy, setBusy] = React.useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <AnimatePresence>
        {open && (
          <AlertDialogPrimitive.Portal forceMount>
            <AlertDialogPrimitive.Overlay asChild forceMount>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fastTransition}
                className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm"
              />
            </AlertDialogPrimitive.Overlay>

            <AlertDialogPrimitive.Content {...focus} asChild forceMount>
              <motion.div
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: 4 }}
                transition={softSpring}
                className={cn(
                  "fixed left-1/2 top-1/2 z-[111] w-[calc(100vw-2rem)] max-w-md",
                  "-translate-x-1/2 -translate-y-1/2",
                  "max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface-overlay p-4 [overflow-wrap:anywhere] shadow-elev-4 sm:p-6"
                )}
              >
                <div className="flex gap-4">
                  {tone === "critical" && (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-critical-soft">
                      <AlertTriangle className="h-5 w-5 text-critical" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-1.5">
                    <AlertDialogPrimitive.Title className="text-base font-semibold tracking-tight text-text">
                      {title}
                    </AlertDialogPrimitive.Title>
                    <AlertDialogPrimitive.Description className="text-sm text-text-muted text-pretty">
                      {consequence}
                    </AlertDialogPrimitive.Description>
                  </div>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <AlertDialogPrimitive.Cancel asChild>
                    <Button variant="secondary" disabled={busy}>
                      {cancelLabel}
                    </Button>
                  </AlertDialogPrimitive.Cancel>
                  <Button
                    variant={tone === "critical" ? "danger" : "primary"}
                    loading={busy}
                    onClick={handleConfirm}
                  >
                    {confirmLabel}
                  </Button>
                </div>
              </motion.div>
            </AlertDialogPrimitive.Content>
          </AlertDialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </AlertDialogPrimitive.Root>
  );
}

/**
 * Hook form for one-off confirms, so a caller doesn't need to hand-manage
 * open state and a pending callback for every destructive button.
 */
export function useConfirm() {
  const [state, setState] = React.useState<
    (Omit<ConfirmDialogProps, "open" | "onOpenChange"> & { key: number }) | null
  >(null);

  const confirm = React.useCallback(
    (options: Omit<ConfirmDialogProps, "open" | "onOpenChange">) => {
      setState({ ...options, key: Date.now() });
    },
    []
  );

  const element = (() => {
    if (!state) return null;
    const { key, ...options } = state;
    return (
      <ConfirmDialog
        key={key}
        {...options}
        open
        onOpenChange={(next) => {
          if (!next) setState(null);
        }}
      />
    );
  })();

  return { confirm, confirmDialog: element };
}
