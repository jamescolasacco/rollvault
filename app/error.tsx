"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { Button } from "@/components/ui/Button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 px-6 pb-16 pt-[calc(4rem+env(safe-area-inset-top))] text-center">
      <SiteHeader className="absolute inset-x-0 top-0 border-transparent" />
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-critical-soft">
        <AlertTriangle className="h-5 w-5 text-critical" />
      </div>
      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="max-w-sm text-sm text-text-muted">
          That page failed to load. Trying again usually clears it.
        </p>
      </div>
      <Button variant="primary" size="sm" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
