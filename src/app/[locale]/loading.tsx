import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-16 sm:px-6 lg:px-8" aria-busy="true">
      <Skeleton className="h-10 w-2/3 max-w-lg bg-ivory-deep" />
      <Skeleton className="h-5 w-full max-w-2xl bg-ivory-deep" />
      <div className="grid gap-6 pt-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-[4/5] bg-ivory-deep" />
        ))}
      </div>
    </div>
  );
}
