import { Camera } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center gap-6 px-6 pb-16 pt-[calc(4rem+env(safe-area-inset-top))] text-center">
      <SiteHeader className="absolute inset-x-0 top-0 border-transparent" />
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-raised ring-1 ring-line">
        <Camera className="h-5 w-5 text-text-faint" />
      </div>
      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">
          This frame doesn&apos;t exist
        </h1>
        <p className="max-w-sm text-sm text-text-muted">
          The page you were looking for isn&apos;t here.
        </p>
      </div>
      <ButtonLink href="/" variant="secondary" size="sm">
        Back to RollVault
      </ButtonLink>
    </main>
  );
}
