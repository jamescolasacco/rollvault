"use client";

import { useEffect } from "react";

/**
 * Locks page scroll for full-viewport gallery routes.
 *
 * Replaces the previous approach of a server component emitting a raw
 * <style> tag with `html, body { overflow: hidden !important }`. That leaked
 * globally, could not be undone on navigation, and left the styles in the
 * document if the route was reached client-side. This applies on mount,
 * restores exactly what it found on unmount, and is scoped to the route that
 * renders it.
 */
export function LockBodyScroll() {
  useEffect(() => {
    const { body, documentElement: html } = document;
    const previous = {
      bodyOverflow: body.style.overflow,
      htmlOverflow: html.style.overflow,
      overscroll: body.style.overscrollBehavior,
    };

    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    // iOS Safari will still rubber-band the document behind a fixed layout
    // unless overscroll chaining is cut here.
    body.style.overscrollBehavior = "none";

    return () => {
      body.style.overflow = previous.bodyOverflow;
      html.style.overflow = previous.htmlOverflow;
      body.style.overscrollBehavior = previous.overscroll;
    };
  }, []);

  return null;
}
