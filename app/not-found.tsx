import Link from "next/link";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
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
      <Link href="/">
        <Button variant="secondary" size="sm">
          Back to RollVault
        </Button>
      </Link>
    </div>
  );
}
