import { SiteHeader } from "@/components/SiteHeader";
import { Skeleton } from "@/components/ui/primitives";

export default function ProfileLoading() {
  return (
    <div
      data-surface="gallery"
      className="min-h-dvh bg-surface"
      aria-busy="true"
      aria-label="Loading profile"
    >
      <SiteHeader />
      <div className="mx-auto w-full max-w-2xl px-4 pt-12 sm:px-6 sm:pt-20">
        <div className="flex flex-col items-center gap-4">
          <Skeleton className="h-24 w-24 rounded-full" />
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-64" />
        </div>
        <div className="mt-14 space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-sm" />
          ))}
        </div>
      </div>
    </div>
  );
}
