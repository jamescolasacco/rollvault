import { Skeleton } from "@/components/ui/primitives";

/**
 * Content-shaped skeleton. The vault had no loading state at all, so every
 * navigation showed a blank stall while data was fetched.
 */
export default function VaultLoading() {
  return (
    <div className="space-y-12" aria-busy="true" aria-label="Loading your vault">
      <div className="space-y-3 border-b border-line pb-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>

      <div className="space-y-5">
        <Skeleton className="h-6 w-40" />
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[6.25rem] rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
