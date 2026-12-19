import Link from "next/link";
import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { ADMIN_GRADIENT, AdminCard } from "@/components/admin/ui";
import type { AdminStatCard } from "@/types";

const format = (value: number) => value.toLocaleString("en-US");

/** Trend badge: green up, red down, grey flat; "+N new" when there is no earlier period to compare with. */
function TrendBadge({ stat, range }: { stat: AdminStatCard; range: number }) {
  const title = `New in the last ${range} days, compared with the ${range} days before`;
  if (stat.change === null) {
    if (!stat.added) return null;
    return (
      <span title={title} className="rounded-full bg-[#e9f9ef] px-3 py-1 text-[13px] font-medium text-[#22a559] dark:bg-[#22a559]/15 dark:text-[#4ade80]">
        +{format(stat.added)} new
      </span>
    );
  }
  const up = stat.change > 0;
  const down = stat.change < 0;
  const Icon = down ? TrendingDown : TrendingUp;
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${
        up
          ? "bg-[#e9f9ef] text-[#22a559] dark:bg-[#22a559]/15 dark:text-[#4ade80]"
          : down
            ? "bg-[#ffecef] text-[#e5364f] dark:bg-[#ff5870]/15 dark:text-[#ff7d91]"
            : "bg-black/[0.05] text-black/50 dark:bg-white/10 dark:text-white/55"
      }`}
    >
      <Icon size={15} strokeWidth={2} />
      {Math.abs(stat.change)}%
    </span>
  );
}

export default function StatCard({
  icon: Icon,
  label,
  stat,
  range,
  href,
  loading,
}: {
  icon: LucideIcon;
  label: string;
  stat: AdminStatCard | undefined;
  range: number;
  href?: string;
  loading?: boolean;
}) {
  const body = (
    <AdminCard className="flex h-full min-h-[132px] flex-col justify-between p-5 transition-shadow hover:shadow-[0_6px_22px_rgba(17,17,26,0.1)]">
      <div className="flex items-start justify-between gap-3">
        <span className={`flex size-[38px] items-center justify-center rounded-lg text-white ${ADMIN_GRADIENT}`}>
          <Icon size={19} strokeWidth={1.8} />
        </span>
        {stat && <TrendBadge stat={stat} range={range} />}
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        {loading || !stat ? (
          <span className="h-7 w-16 animate-pulse rounded-md bg-black/[0.06] dark:bg-white/10" />
        ) : (
          <span className="text-xl font-semibold tracking-tight">{format(stat.value)}</span>
        )}
        <span className="text-right text-sm">{label}</span>
      </div>
    </AdminCard>
  );
  return href ? (
    <Link href={href} className="block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff5870]">
      {body}
    </Link>
  ) : (
    body
  );
}
