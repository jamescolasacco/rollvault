"use client";

import { useState, useSyncExternalStore } from "react";
import { brandAssets } from "@/lib/brandAssets";
import Image from "next/image";
import { Download, Share, SquarePlus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { toast } from "@/components/ui/Toast";
import { getInstallOffer, promptInstall, subscribeToInstall } from "@/lib/install";

export function InstallApp() {
  const offer = useSyncExternalStore(subscribeToInstall, getInstallOffer, () => null);
  const [showSteps, setShowSteps] = useState(false);
  if (!offer) return null;

  async function install() {
    if (offer === "ios") {
      setShowSteps(true);
      return;
    }
    try {
      await promptInstall();
    } catch {
      toast.error("Couldn’t open the install prompt. Try installing from your browser menu.");
    }
  }

  return (
    <div className="flex justify-center">
      <Button type="button" variant="ghost" className="min-h-11" onClick={install}>
        {offer === "ios" ? (
          <><SquarePlus size={16} aria-hidden /> Add to Home Screen</>
        ) : (
          <><Download size={16} aria-hidden /> Install RollVault</>
        )}
      </Button>
      <Dialog
        open={showSteps}
        onOpenChange={setShowSteps}
        title={
          <span className="flex items-center gap-3">
            <Image src={brandAssets.apple} alt="" width={48} height={48} unoptimized className="rounded-xl" />
            Add RollVault to your Home Screen
          </span>
        }
        size="sm"
      >
        <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-text-muted marker:text-text-faint">
          <li>
            Tap <Share className="inline align-text-bottom" size={16} aria-hidden />{" "}
            <strong className="text-text">Share</strong>. In Safari, you may need to open the page menu first.
          </li>
          <li>
            Scroll down and tap <strong className="text-text">Add to Home Screen</strong>.
          </li>
          <li>
            Turn on <strong className="text-text">Open as Web App</strong> if shown,
            then tap <strong className="text-text">Add</strong>.
          </li>
        </ol>
      </Dialog>
    </div>
  );
}
