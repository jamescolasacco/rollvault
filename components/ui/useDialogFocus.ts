"use client";

import { useRef } from "react";

// These dialogs have programmatic openers, so Radix has no Trigger ref
// to restore. Remember the actual opener before focus enters the portal.
export function useDialogFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus(event: Event) {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const target = event.target instanceof HTMLElement
        ? event.target.querySelector<HTMLElement>("[data-initial-focus]")
        : null;
      if (target) {
        event.preventDefault();
        target.focus({ preventScroll: true });
      }
    },
    onCloseAutoFocus(event: Event) {
      event.preventDefault();
      if (opener.current?.isConnected && document.activeElement === document.body) {
        opener.current.focus({ preventScroll: true });
      }
    },
  };
}
