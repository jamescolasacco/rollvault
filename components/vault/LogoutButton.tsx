"use client";

import * as React from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { toast } from "@/components/ui/Toast";
import { Tooltip } from "@/components/ui/Tooltip";

/**
 * Sign out, behind a confirmation.
 *
 * The old version hand-rolled its own overlay with inline `position: fixed`
 * styles and no Escape handler, focus trap, or dialog role. This is the
 * shared Dialog primitive, so all of that comes from Radix.
 */
export function LogoutButton() {
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  return (
    <>
      <Tooltip content="Sign out">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Sign out"
          className="rounded-md p-3 sm:p-2 text-text-faint transition-colors hover:bg-surface-hover hover:text-accent"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </Tooltip>

      <Dialog
        open={open}
        onOpenChange={(next) => !busy && setOpen(next)}
        size="sm"
        title="Leave the darkroom?"
        description="You'll be signed out of RollVault on this device. Your vault stays exactly as you left it."
        footer={
          <>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Stay
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await signOut({ callbackUrl: "/" });
                } catch {
                  setBusy(false);
                  toast.error("Couldn't sign out. Check your connection and try again.");
                }
              }}
            >
              Sign out
            </Button>
          </>
        }
      />
    </>
  );
}
