import Link from "next/link";
import { AdminCard } from "@/components/admin/ui";

const SIZE = 156;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// Brand palette: live = brand pink, completed = soft pink, cancelled = ink (light in dark mode).
const segments = [
  { key: "live", label: "Live", stroke: "stroke-[#ff5870]", dot: "bg-[#ff5870]" },
  { key: "completed", label: "Completed", stroke: "stroke-[#ffb3c0] dark:stroke-[#ffb3c0]/80", dot: "bg-[#ffb3c0]" },
  { key: "cancelled", label: "Cancelled", stroke: "stroke-[#141414] dark:stroke-white/70", dot: "bg-[#141414] dark:bg-white/70" },
] as const;

type Counts = { total: number; live: number; completed: number; cancelled: number };

/** Ring split into live / completed / cancelled plans, with the total in the middle. */
export default function PlansDonut({ plans, loading }: { plans: Counts | undefined; loading?: boolean }) {
  const total = plans?.total ?? 0;
  let offset = 0;

  return (
    <AdminCard className="flex h-full flex-col p-6">
      <h2 className="text-lg font-semibold tracking-tight">Plans Overview</h2>
      <p className="mt-1 text-[13px] text-black/60 dark:text-white/60">Live vs. completed vs. cancelled</p>

      <div className="relative mx-auto mt-6" style={{ width: SIZE, height: SIZE }}>
        {loading && !plans ? (
          <div className="size-full animate-pulse rounded-full border-[26px] border-black/[0.05] dark:border-white/[0.06]" />
        ) : (
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${total} plans in total`}>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-[#fde6e5] dark:stroke-white/10" />
            {total > 0 &&
              segments.map(({ key, stroke }) => {
                const value = plans![key];
                if (!value) return null;
                const length = (value / total) * CIRCUMFERENCE;
                const circle = (
                  <circle
                    key={key}
                    cx={SIZE / 2}
                    cy={SIZE / 2}
                    r={RADIUS}
                    fill="none"
                    className={stroke}
                    strokeWidth={STROKE}
                    strokeDasharray={`${length} ${CIRCUMFERENCE - length}`}
                    strokeDashoffset={-offset}
                    transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
                  />
                );
                offset += length;
                return circle;
              })}
          </svg>
        )}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tracking-tight">{plans ? total.toLocaleString("en-US") : "–"}</span>
          <span className="mt-0.5 text-[13px] text-black/60 dark:text-white/60">Total Plans</span>
        </div>
      </div>

      <ul className="mt-6 space-y-2">
        {segments.map(({ key, label, dot }) => (
          <li key={key}>
            <Link
              href={`/admin/plans?status=${key === "live" ? "LIVE" : key === "cancelled" ? "CANCELLED" : "ENDED"}`}
              className="flex items-center justify-between gap-3 rounded-md text-[13px] hover:text-[#ff5870]"
            >
              <span className="flex items-center gap-2.5 text-black/60 dark:text-white/60">
                <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />
                {label}
              </span>
              <span className="tabular-nums">{plans ? plans[key].toLocaleString("en-US") : "–"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </AdminCard>
  );
}
