export function DiscoverCategoriesSkeleton() {
  const widths = ["w-16", "w-24", "w-24", "w-20", "w-24", "w-24", "w-20"];
  return (
    <div className="mt-5 flex gap-3 overflow-x-auto pb-2" aria-label="Loading categories">
      {widths.map((width, index) => (
        <div
          key={index}
          className={`h-[42px] shrink-0 animate-pulse rounded-md border border-black/10 bg-black/[0.06] dark:border-white/10 dark:bg-white/[0.08] ${width}`}
        />
      ))}
    </div>
  );
}

export function DiscoverDeckSkeleton() {
  return (
    <div className="relative h-full w-full" aria-label="Loading plans" role="status">
      {/* Right peek card */}
      <div className="absolute right-0 top-24 h-64 w-44 animate-pulse rounded-xl bg-black/[0.06] opacity-70 dark:bg-white/[0.08] sm:h-80 sm:w-56" />
      {/* Left peek card */}
      <div className="absolute left-2 top-32 h-60 w-40 animate-pulse rounded-xl bg-black/[0.05] opacity-50 dark:bg-white/[0.06] sm:h-72 sm:w-48" />
      {/* Center main card */}
      <div className="absolute left-1/2 top-1/2 flex h-[410px] w-64 -translate-x-1/2 -translate-y-1/2 flex-col justify-end overflow-hidden rounded-2xl border border-black/10 bg-black/[0.08] p-4 shadow-2xl dark:border-white/10 dark:bg-[#161616] sm:h-[430px] sm:w-72">
        <div className="h-6 w-20 animate-pulse rounded-full bg-black/15 dark:bg-white/15" />
        <div className="mt-3 h-4 w-32 animate-pulse rounded bg-black/15 dark:bg-white/15" />
        <div className="mt-2 h-4 w-48 animate-pulse rounded bg-black/10 dark:bg-white/10" />
        <div className="mt-2.5 h-3 w-36 animate-pulse rounded bg-black/10 dark:bg-white/10" />
        <div className="mt-1.5 h-3 w-28 animate-pulse rounded bg-black/10 dark:bg-white/10" />
        <div className="mt-4 flex justify-between">
          <div className="size-9 animate-pulse rounded-full bg-black/15 dark:bg-white/15" />
          <div className="size-9 animate-pulse rounded-full bg-black/15 dark:bg-white/15" />
          <div className="size-9 animate-pulse rounded-full bg-black/15 dark:bg-white/15" />
        </div>
      </div>
    </div>
  );
}

export function DiscoverPageSkeleton() {
  return (
    <div className="w-full px-6 pb-6 sm:px-10 sm:pb-8 lg:px-16 xl:px-24">
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="h-12 flex-1 animate-pulse rounded-md bg-black/[0.06] dark:bg-white/[0.08]" />
        <div className="h-12 w-full animate-pulse rounded-md bg-black/[0.06] dark:bg-white/[0.08] sm:w-28" />
      </div>

      <DiscoverCategoriesSkeleton />

      <div className="mt-10 grid gap-12 lg:min-h-[calc(100dvh-15rem)] lg:grid-cols-[0.85fr_1.15fr] lg:items-center xl:gap-20">
        <section className="space-y-4">
          <div className="h-9 w-72 max-w-full animate-pulse rounded-md bg-black/[0.08] dark:bg-white/10" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-black/[0.06] dark:bg-white/[0.08]" />
          <div className="mt-8 max-w-xl space-y-6 pt-2">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="space-y-2 border-b border-black/10 pb-4 dark:border-white/15">
                <div className="h-4 w-44 animate-pulse rounded bg-black/[0.07] dark:bg-white/10" />
                <div className="ml-7 h-3 w-64 max-w-full animate-pulse rounded bg-black/[0.05] dark:bg-white/[0.07]" />
              </div>
            ))}
          </div>
        </section>

        <section className="relative mx-auto h-[460px] w-full max-w-[720px] overflow-hidden">
          <DiscoverDeckSkeleton />
        </section>
      </div>
    </div>
  );
}
