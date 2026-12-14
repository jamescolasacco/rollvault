import { SiteHeader } from "@/components/SiteHeader";
import { Skeleton } from "@/components/ui/primitives";

/**
 * Roll-viewer skeleton.
 *
 * Scoped here rather than inherited from the profile segment: a loading.tsx
 * applies to its whole subtree, so without this the roll viewer rendered the
 * profile's skeleton — an avatar circle and stacked list cards, which is
 * nothing like the layout that follows.
 */
export default function RollViewerLoading() {
  return (
    <div
      data-surface="gallery"
      className="flex h-dvh flex-col overflow-hidden bg-surface"
      aria-busy="true"
      aria-label="Loading roll"
    >
      <SiteHeader />

      <div className="flex shrink-0 flex-col items-center gap-3 px-6 pb-4 pt-6 sm:pt-8">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-5 w-96 max-w-full" />
        <Skeleton className="h-3 w-64 max-w-full" />
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-12 px-6">
        <Skeleton className="hidden h-[45vh] w-[20vw] shrink-0 rounded-sm sm:block" />
        <Skeleton className="h-[45vh] w-full max-w-3xl shrink-0 rounded-sm" />
        <Skeleton className="hidden h-[45vh] w-[20vw] shrink-0 rounded-sm sm:block" />
      </div>

      <div className="flex h-20 shrink-0 items-center justify-center">
        <Skeleton className="h-3 w-48" />
      </div>
    </div>
  );
}
