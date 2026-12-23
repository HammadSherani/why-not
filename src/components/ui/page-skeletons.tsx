import { Skeleton } from "@/components/ui/Skeleton";

const card = "rounded-xl border border-black/10 bg-black/[0.02] p-5 dark:border-white/10 dark:bg-[#101010]";

/** The profile card: photo, name, bio and details on the left, buttons or stats on the right. */
export function ProfileCardSkeleton({ side = "buttons" }: { side?: "buttons" | "stats" }) {
  return (
    <div className={card}>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <Skeleton className="size-20 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-44 max-w-full" />
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3.5 w-full max-w-md" />
            <Skeleton className="h-3.5 w-2/3 max-w-xs" />
            <div className="flex gap-4 pt-1">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-32" />
            </div>
          </div>
        </div>
        {side === "buttons" ? (
          <div className="flex gap-3">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-24" />
          </div>
        ) : (
          <div className="flex gap-6">
            {[0, 1, 2].map((item) => (
              <div key={item} className="flex flex-col items-center gap-2">
                <Skeleton className="h-6 w-8" />
                <Skeleton className="h-3 w-16" />
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="mt-5 flex gap-2">
        <Skeleton className="h-7 w-16 rounded-full" />
        <Skeleton className="h-7 w-20 rounded-full" />
        <Skeleton className="h-7 w-14 rounded-full" />
      </div>
    </div>
  );
}

/** A grid of plan cards: photo on top, category pill, title and details below. */
export function PlanCardsSkeleton({
  count = 4,
  className = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3",
  imageClass = "h-36",
}: {
  count?: number;
  /** Pass "contents" to drop the cards straight into a grid the page already has. */
  className?: string;
  imageClass?: string;
}) {
  return (
    <div className={className}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#111]">
          <Skeleton className={`${imageClass} rounded-none`} />
          <div className="space-y-2.5 p-4">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Rows of a simple list: avatar, two lines of text and an action on the right. */
export function ListRowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-xl border border-black/10 p-3 dark:border-white/10">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-36 max-w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-8 w-20" />
        </div>
      ))}
    </div>
  );
}

/** A form: label and field pairs, then a submit button. */
export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <div className="space-y-5">
      {Array.from({ length: fields }, (_, index) => (
        <div key={index} className="space-y-2">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      ))}
      <Skeleton className="h-11 w-40 rounded-lg" />
    </div>
  );
}
