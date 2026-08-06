import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function VaultNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-hover">
        <SearchX className="h-5 w-5 text-text-faint" />
      </div>
      <div className="space-y-2">
        <h1 className="text-lg font-semibold tracking-tight">Not found</h1>
        <p className="max-w-sm text-sm text-text-muted">
          That roll or archive doesn&apos;t exist, or it isn&apos;t yours.
        </p>
      </div>
      <Link href="/vault">
        <Button variant="secondary" size="sm">
          Back to your vault
        </Button>
      </Link>
    </div>
  );
}
