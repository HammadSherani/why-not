import { Loader2 } from "lucide-react";

const Bar = ({ className }: { className: string }) => (
  <div className={`animate-pulse rounded-md bg-[#ececec] ${className}`} />
);

/**
 * Placeholder in the shape of a profile-setup step, shown while the profile loads
 * (instead of a blank grey page) and as the route's loading.tsx.
 */
export default function SetupSkeleton({ wide = false }: { wide?: boolean }) {
  return (
    <main className="min-h-screen bg-[#d0d0d0] px-3 py-6 sm:px-6 sm:py-10" aria-busy="true">
      <div
        className={`mx-auto w-full rounded-xl bg-white p-5 shadow-sm sm:p-8 ${wide ? "max-w-5xl" : "max-w-3xl"}`}
      >
        <div className="flex items-center justify-between">
          <Bar className="h-3 w-12" />
          <Bar className="h-3 w-10" />
        </div>
        <Bar className="mt-2 h-1.5 w-full rounded-full" />

        <Bar className="mt-5 h-6 w-56" />
        <Bar className="mt-2 h-3 w-72 max-w-full" />

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index}>
              <Bar className="h-2.5 w-20" />
              <Bar className="mt-2 h-10 w-full" />
            </div>
          ))}
        </div>
        <Bar className="mt-4 h-2.5 w-16" />
        <Bar className="mt-2 h-16 w-full" />
        <Bar className="mt-4 h-2.5 w-24" />
        <Bar className="mt-2 h-10 w-full" />

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#666]" role="status">
          <Loader2 size={14} className="animate-spin text-[#ff5870]" />
          Loading your profile...
        </div>
      </div>
    </main>
  );
}
