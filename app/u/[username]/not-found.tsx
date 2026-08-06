import Link from "next/link";
import { Camera } from "lucide-react";

export default function NotFound() {
  return (
    <div
      data-surface="gallery"
      className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-surface px-6 text-center text-text"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-raised ring-1 ring-line">
        <Camera className="h-5 w-5 text-text-faint" />
      </div>
      <div className="space-y-2">
        <h1 className="text-xl font-semibold tracking-tight">Nothing here</h1>
        <p className="max-w-sm text-sm text-text-muted">
          This photographer, roll or archive doesn&apos;t exist — or it&apos;s
          no longer public.
        </p>
      </div>
      <Link
        href="/"
        className="font-mono text-[11px] uppercase tracking-[0.14em] text-text-faint underline underline-offset-4 transition-colors hover:text-text"
      >
        Back to RollVault
      </Link>
    </div>
  );
}
