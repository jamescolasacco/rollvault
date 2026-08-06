"use client";

import * as React from "react";
import { Check, Link2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { fastTransition } from "@/lib/motion";
import { toast } from "@/components/ui/Toast";

/**
 * Copy-link control.
 *
 * Replaces the two near-identical components (ShareButton and ShareIcon) that
 * each carried their own copy of the clipboard fallback. Feedback now goes
 * through the toast system as well as the inline icon swap, so the
 * confirmation is announced rather than only drawn.
 */
export function ShareButton({
  url,
  label = "Share",
  iconOnly = false,
  className,
}: {
  url?: string;
  label?: string;
  iconOnly?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    []
  );

  const handleShare = async () => {
    const shareUrl = url || window.location.href;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        // Plain HTTP origins (LAN testing on a phone) have no async clipboard.
        const textArea = document.createElement("textarea");
        textArea.value = shareUrl;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        textArea.remove();
      }

      setCopied(true);
      toast.success("Link copied", { description: shareUrl });

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy the link", {
        description: "Copy it from the address bar instead.",
      });
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={copied ? "Link copied" : `${label} — copy link`}
      className={cn(
        "inline-flex items-center gap-2 rounded-md border border-line",
        "font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted",
        "transition-colors duration-[--dur-fast] hover:border-line-strong hover:text-text",
        iconOnly ? "h-9 w-9 justify-center border-transparent" : "h-9 px-3",
        className
      )}
    >
      <span className="relative flex h-4 w-4 items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {copied ? (
            <motion.span
              key="check"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={fastTransition}
              className="absolute"
            >
              <Check className="h-4 w-4 text-positive" />
            </motion.span>
          ) : (
            <motion.span
              key="link"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={fastTransition}
              className="absolute"
            >
              <Link2 className="h-4 w-4" />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      {!iconOnly && <span>{copied ? "Copied" : label}</span>}
    </button>
  );
}
