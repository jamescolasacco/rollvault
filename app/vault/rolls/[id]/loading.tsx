import { Skeleton } from "@/components/ui/primitives";

export default function RollEditorLoading() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading roll">
      <div className="space-y-4 border-b border-line pb-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Skeleton className="h-40 rounded-xl" />
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}
