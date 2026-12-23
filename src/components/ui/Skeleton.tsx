import { cn } from "@/lib/utils";

/** A grey pulsing block that stands in for content while it loads. Size and shape come from className. */
export function Skeleton({ className = "" }: { className?: string }) {
  // cn lets a caller's rounded-full / rounded-none replace the default corners instead of clashing.
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-black/[0.07] dark:bg-white/[0.08]", className)} />;
}

/** Wraps a page's skeleton so screen readers hear one "Loading" instead of empty blocks. */
export function SkeletonRegion({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-label={label} aria-busy className={className}>
      {children}
    </div>
  );
}
