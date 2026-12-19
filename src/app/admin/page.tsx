"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowUpRight, CalendarDays, Clock3, ShieldCheck, Users } from "lucide-react";
import ActivityList from "@/components/admin/ActivityList";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import PlansDonut from "@/components/admin/PlansDonut";
import RangeSelect from "@/components/admin/RangeSelect";
import RegistrationChart from "@/components/admin/RegistrationChart";
import StatCard from "@/components/admin/StatCard";
import { AdminCard } from "@/components/admin/ui";
import { apiGet, errorMessage } from "@/lib/api-client";
import type { AdminDashboard, AdminRange } from "@/types";

export default function AdminDashboardPage() {
  const [range, setRange] = useState<AdminRange>(30);
  const [chartDays, setChartDays] = useState<AdminRange>(7);
  const [data, setData] = useState<AdminDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const load = useCallback(async (rangeDays: AdminRange, chart: AdminRange) => {
    const requestId = ++latest.current;
    setLoading(true);
    const tz = new Date().getTimezoneOffset();
    const result = await apiGet<AdminDashboard>(`/api/admin/dashboard?range=${rangeDays}&chart=${chart}&tz=${tz}`);
    if (requestId !== latest.current) return;
    setLoading(false);
    if (result.success) setData(result.data);
    else toast.error(errorMessage(result));
  }, []);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(range, chartDays);
  }, [load, range, chartDays]);

  const cards = data?.cards;

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        actions={<RangeSelect value={range} onChange={setRange} />}
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Total users" stat={cards?.totalUsers} range={range} href="/admin/users" loading={loading} />
        <StatCard icon={CalendarDays} label="Live Plans" stat={cards?.livePlans} range={range} href="/admin/plans?status=LIVE" loading={loading} />
        <StatCard icon={Clock3} label="Pending Requests" stat={cards?.pendingRequests} range={range} href="/admin/plans?status=LIVE" loading={loading} />
        <StatCard
          icon={ShieldCheck}
          label="Verification Requests"
          stat={cards?.verificationRequests}
          range={range}
          href="/admin/users?status=PENDING"
          loading={loading}
        />
      </div>

      <div className="mt-7 grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <RegistrationChart points={data?.registrations} days={chartDays} onDaysChange={setChartDays} loading={loading} />
        <PlansDonut plans={data?.plans} loading={loading} />
      </div>

      <AdminCard className="mt-7 px-6 pb-3 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">Recent Activity</h2>
          <Link
            href="/admin/audit-logs"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#ff4d67] hover:underline hover:underline-offset-4"
          >
            View All Activity <ArrowUpRight size={20} />
          </Link>
        </div>
        <div className="mt-2">
          <ActivityList items={data?.activity} loading={loading} />
        </div>
      </AdminCard>
    </>
  );
}
