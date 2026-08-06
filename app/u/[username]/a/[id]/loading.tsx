import { Skeleton } from "@/components/ui/primitives";

/** Archive skeleton — scoped so it doesn't inherit the profile's shape. */
export default function ArchiveLoading() {
  return (
    <div
      data-surface="gallery"
      className="min-h-dvh bg-surface"
      aria-busy="true"
      aria-label="Loading archive"
    >
      <div className="h-14 border-b border-line sm:h-16" />

      <div className="mx-auto w-full max-w-2xl px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="flex flex-col items-center gap-4 border-b border-line pb-8">
          <Skeleton className="h-11 w-11 rounded-full" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-72 max-w-full" />
          <Skeleton className="h-3 w-32" />
        </div>

        <div className="mt-10 space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-sm" />
          ))}
        </div>
      </div>
    </div>
  );
}
