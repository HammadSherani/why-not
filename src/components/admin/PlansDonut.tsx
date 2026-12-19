import Link from "next/link";
import { AdminCard } from "@/components/admin/ui";

const SIZE = 156;
const STROKE = 22;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const segments = [
  { key: "live", label: "Live", color: "#ff8a7a", dot: "bg-[#ff8a7a]" },
  { key: "completed", label: "Completed", color: "#fbb1ab", dot: "bg-[#fb9c93]" },
  { key: "cancelled", label: "Cancelled", color: "#3ecf6e", dot: "bg-[#3ecf6e]" },
] as const;

type Counts = { total: number; live: number; completed: number; cancelled: number };

/** Ring split into live / completed / cancelled plans, with the total in the middle. */
export default function PlansDonut({ plans, loading }: { plans: Counts | undefined; loading?: boolean }) {
  const total = plans?.total ?? 0;
  let offset = 0;

  return (
    <AdminCard className="flex h-full flex-col p-6">
      <h2 className="text-lg font-semibold tracking-tight">Plans Overview</h2>
      <p className="mt-1 text-[13px] text-black/55 dark:text-white/55">Live vs. completed vs. cancelled</p>

      <div className="relative mx-auto mt-6" style={{ width: SIZE, height: SIZE }}>
        {loading && !plans ? (
          <div className="size-full animate-pulse rounded-full border-[26px] border-black/[0.05] dark:border-white/[0.06]" />
        ) : (
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${total} plans in total`}>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-[#fde6e5] dark:stroke-white/10" />
            {total > 0 &&
              segments.map(({ key, color }) => {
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
                    stroke={color}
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
          <span className="mt-0.5 text-[13px] text-black/55 dark:text-white/55">Total Plans</span>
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
