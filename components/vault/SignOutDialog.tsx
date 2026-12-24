"use client";

import * as React from "react";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { toast } from "@/components/ui/Toast";

/** Sign out, behind a confirmation. Opened from the account menu. */
export function SignOutDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [busy, setBusy] = React.useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !busy && onOpenChange(next)}
      size="sm"
      title="Leave the darkroom?"
      description="You'll be signed out of RollVault on this device. Your vault stays exactly as you left it."
      footer={
        <>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => onOpenChange(false)}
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
  );
}
