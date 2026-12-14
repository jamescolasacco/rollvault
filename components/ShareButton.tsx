"use client";

import * as React from "react";
import { Check, Link2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { fastTransition } from "@/lib/motion";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Field";
import { toast } from "@/components/ui/Toast";

/** Prefer the clipboard, with a selectable public URL on denied or insecure origins. */
export function ShareButton({
  url,
  label = "Share",
  iconOnly = false,
  compact = false,
  className,
}: {
  url?: string;
  label?: string;
  iconOnly?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const [manualUrl, setManualUrl] = React.useState<string | null>(null);
  const timeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(
    () => () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    },
    []
  );

  const handleShare = async () => {
    const shareUrl = new URL(url || window.location.href, window.location.origin).href;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied", { description: shareUrl });
      timeoutRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setManualUrl(shareUrl);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleShare}
        aria-label={copied ? "Link copied" : `${label} — copy link`}
        className={cn(
          "inline-flex items-center gap-2 rounded-md border border-line",
          "font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted",
          "transition-colors duration-(--dur-fast) hover:border-line-strong hover:text-text",
          iconOnly ? "h-10 w-10 justify-center border-transparent" : "h-10 px-3",
          compact && "max-[400px]:w-10 max-[400px]:justify-center max-[400px]:px-0",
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
        {!iconOnly && <span className={compact ? "max-[400px]:sr-only" : undefined}>{copied ? "Copied" : label}</span>}
      </button>
      {manualUrl && (
        <Dialog
          open
          onOpenChange={(open) => { if (!open) setManualUrl(null); }}
          title="Copy link"
          description="Your browser couldn’t copy automatically. Select and copy the link below."
        >
          <Input
            aria-label="Share link"
            value={manualUrl}
            readOnly
            data-initial-focus
            onFocus={(event) => event.currentTarget.select()}
            onClick={(event) => event.currentTarget.select()}
          />
        </Dialog>
      )}
    </>
  );
}
