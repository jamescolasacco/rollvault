"use client";

import * as React from "react";
import { useDialogFocus } from "@/components/ui/useDialogFocus";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { AnimatePresence, motion } from "framer-motion";
import { Trash2, X } from "lucide-react";
import { Button } from "./Button";
import { useConfirm } from "./ConfirmDialog";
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

type DialogEditor = {
  dirty: boolean;
  saving: boolean;
  /** A separate operation, such as a cover upload, blocks closing and saving. */
  busy?: boolean;
  label?: string;
  disabled?: boolean;
  error?: string | null;
  status?: React.ReactNode;
  discardMessage?: string;
  /** Creation forms have a primary action even before the first edit. */
  showAction?: boolean;
} & ({ form: string; onSave?: never } | { form?: never; onSave: () => void });

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  /** Hide the title visually but keep it for assistive tech. */
  hideTitle?: boolean;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  editor?: DialogEditor;
  surface?: "gallery";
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

// The keyboard can shrink and pan the visual viewport without changing 100dvh.
// Only the fields scroll. Keep both actions and the focused field in reach.
function watchEditor(body: HTMLDivElement | null) {
  const panel = body?.parentElement;
  if (!body || !panel) return;
  const viewport = window.visualViewport;
  const sync = () => {
    if (!viewport || viewport.scale > 1) return;
    panel.style.setProperty("--editor-height", `${viewport.height}px`);
    panel.style.top = `${viewport.offsetTop + viewport.height / 2}px`;
  };
  sync();
  viewport?.addEventListener("resize", sync);
  viewport?.addEventListener("scroll", sync);
  // Size once per width. A toggle can reveal help text at the same time as
  // Save, so let the fields scroll instead of recentering the whole panel.
  // The CSS max-height still follows the keyboard and safe area.
  let width = 0;
  const sizePanel = () => {
    if (panel.clientWidth === width) return;
    width = panel.clientWidth;
    panel.style.height = "";
    const overflow = body.scrollHeight - body.clientHeight;
    panel.style.height = `${panel.offsetHeight + overflow}px`;
  };
  sizePanel();
  window.addEventListener("resize", sizePanel);
  const observer = new ResizeObserver(() => {
    const field = document.activeElement;
    if (!field || !body.contains(field)) return;
    const rect = field.getBoundingClientRect();
    const bounds = body.getBoundingClientRect();
    if (rect.bottom > bounds.bottom) body.scrollTop += rect.bottom - bounds.bottom + 12;
    else if (rect.top < bounds.top) body.scrollTop -= bounds.top - rect.top + 12;
  });
  observer.observe(body);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", sizePanel);
    viewport?.removeEventListener("resize", sync);
    viewport?.removeEventListener("scroll", sync);
  };
}

export function DialogDelete({ label, onClick, disabled }: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-6 border-t border-line pt-3">
      <button
        type="button"
        className="-ml-3 inline-flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-critical transition-colors hover:bg-critical-soft disabled:opacity-45"
        onClick={onClick}
        disabled={disabled}
      >
        <Trash2 size={16} aria-hidden />
        {label}
      </button>
    </div>
  );
}

export function Dialog({
  open,
  onOpenChange,
  title,
  hideTitle = false,
  description,
  children,
  footer,
  editor,
  surface,
  size = "md",
  className,
  hideClose = false,
}: DialogProps) {
  const focus = useDialogFocus();
  const { confirm, confirmDialog } = useConfirm();
  const busy = editor?.saving || editor?.busy;
  const showAction = editor?.dirty || editor?.saving || editor?.showAction;
  const requestOpenChange = (next: boolean) => {
    if (next || !editor) return onOpenChange(next);
    if (busy) return;
    if (!editor.dirty) return onOpenChange(false);
    confirm({
      title: "Discard changes?",
      consequence: editor.discardMessage ?? "Your unsaved edits will be lost.",
      cancelLabel: "Keep editing",
      confirmLabel: "Discard changes",
      onConfirm: () => onOpenChange(false),
    });
  };
  const details = description && (
    <DialogPrimitive.Description className="text-sm text-text-muted text-pretty">
      {description}
    </DialogPrimitive.Description>
  );
  return (
    <DialogPrimitive.Root open={open} onOpenChange={requestOpenChange}>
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
                if (event.isComposing || (event.target instanceof Element && event.target.closest("[data-escape-dismiss]"))) {
                  event.preventDefault();
                }
              }}
              asChild
              forceMount
              {...(!description && { "aria-describedby": undefined })}
            >
              <motion.div
                data-surface={surface}
                initial={{ opacity: 0, scale: 0.97, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: 4 }}
                transition={softSpring}
                className={cn(
                  "fixed left-1/2 top-1/2 z-[101] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2",
                  "rounded-xl border border-line bg-surface-overlay shadow-elev-4",
                  "[overflow-wrap:anywhere]",
                  editor
                    ? "flex max-h-[calc(var(--editor-height,100dvh)-2*max(0.75rem,env(safe-area-inset-top),env(safe-area-inset-bottom)))] flex-col overflow-clip"
                    : "popup-scroll max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-4rem)]",
                  SIZES[size],
                  className
                )}
              >
                <div className={cn("flex justify-between gap-4 px-4 sm:px-6",
                  editor ? "shrink-0 items-center border-b border-line py-1.5 sm:py-2" : "items-start pt-5 sm:pt-6"
                )}>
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
                    {!editor && details}
                  </div>

                  {!hideClose && (
                    <DialogPrimitive.Close
                      aria-label="Close dialog"
                      disabled={busy}
                      onMouseDown={(event) => event.preventDefault()}
                      className="-mr-2 grid size-11 shrink-0 place-items-center rounded-md text-text-muted transition-colors hover:bg-surface-hover hover:text-text disabled:opacity-45"
                    >
                      <X size={18} />
                    </DialogPrimitive.Close>
                  )}
                </div>

                {editor ? (
                  <div ref={watchEditor} data-dialog-scroll className="popup-scroll relative min-h-0 flex-auto p-4 [scrollbar-gutter:stable] sm:p-6">
                    {details && <div className="mb-4">{details}</div>}
                    {children}
                  </div>
                ) : children && <div className="p-4 sm:p-6">{children}</div>}

                {/* Reserve the action row even when clean so the fields never jump. */}
                {editor && (
                  <div className={cn(
                    "flex shrink-0 flex-col gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:gap-4 sm:px-6",
                    !showAction && "invisible"
                  )}>
                    {editor.error ? (
                      <p role="alert" className="mr-auto text-sm text-critical">{editor.error}</p>
                    ) : editor.status && (
                      <p role="status" className="mr-auto text-xs text-text-muted">{editor.status}</p>
                    )}
                    <Button
                      type={editor.form ? "submit" : "button"}
                      form={editor.form}
                      variant="primary"
                      loading={editor.saving}
                      disabled={!showAction || editor.busy || editor.disabled}
                      onClick={editor.onSave}
                      onMouseDown={(event) => event.preventDefault()}
                      className="h-11 shrink-0 sm:min-w-32"
                    >
                      {editor.label ?? "Save changes"}
                    </Button>
                  </div>
                )}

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
      {confirmDialog}
    </DialogPrimitive.Root>
  );
}

export const DialogClose = DialogPrimitive.Close;
