"use client";

import { Toaster as SonnerToaster, toast } from "sonner";

/**
 * Toasts replace the scattered alert() calls and the inline `message` strings
 * that ProfileEditor and RollEditorClient used to render next to their save
 * buttons.
 *
 * Styled entirely through tokens so toasts read as neutral inside
 * [data-surface="gallery"] and darkroom-red inside the workshop, matching
 * whichever surface raised them.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      offset={{ bottom: "calc(var(--toast-clearance, 1rem) + env(safe-area-inset-bottom))" }}
      mobileOffset={{ bottom: "calc(var(--toast-clearance, 1rem) + env(safe-area-inset-bottom))" }}
      gap={8}
      visibleToasts={4}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "group flex w-full [overflow-wrap:anywhere] items-start gap-3 rounded-lg border border-line bg-surface-overlay p-3.5 shadow-elev-3 backdrop-blur-sm",
          title: "text-sm font-medium text-text leading-snug",
          description: "text-[13px] text-text-muted leading-snug mt-0.5",
          actionButton:
            "ml-auto shrink-0 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-accent-fg hover:bg-accent-hover transition-colors",
          cancelButton:
            "shrink-0 rounded-md px-2.5 py-1 text-xs text-text-muted hover:text-text transition-colors",
          closeButton:
            "border-line bg-surface-overlay text-text-faint hover:text-text",
          icon: "shrink-0 mt-0.5",
          success: "[&_[data-icon]]:text-positive",
          error: "[&_[data-icon]]:text-critical",
          warning: "[&_[data-icon]]:text-caution",
        },
      }}
    />
  );
}

export { toast };
