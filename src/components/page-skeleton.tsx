import { Skeleton } from "@/components/ui/skeleton";

type Variant = "list" | "form" | "split" | "detail";

/** Placeholder shown instantly while a tab's data streams in. */
export function PageSkeleton({ variant = "list" }: { variant?: Variant }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className="space-y-2 max-md:hidden">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      {variant === "list" && (
        <>
          <div className="flex gap-2">
            <Skeleton className="h-10 flex-1 rounded-lg" />
            <Skeleton className="h-10 w-24 rounded-lg" />
          </div>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </>
      )}
      {variant === "form" && (
        <>
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-11 w-full rounded-xl sm:w-48" />
        </>
      )}
      {variant === "split" && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,22rem)_1fr]">
          <div className="space-y-2">
            {Array.from({ length: 7 }, (_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-96 w-full rounded-2xl max-lg:hidden" />
        </div>
      )}
      {variant === "detail" && (
        <>
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </>
      )}
    </div>
  );
}
