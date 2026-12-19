import Link from "next/link";
import { ArrowLeft, Check, Sparkles } from "lucide-react";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { soonSections, type SoonSection } from "@/components/admin/admin-nav";
import { adminButton } from "@/components/admin/controls";
import { ADMIN_GRADIENT, AdminCard } from "@/components/admin/ui";

/** Placeholder for admin sections that are planned but not built yet. */
export default function AdminComingSoon({ section }: { section: SoonSection }) {
  const { title, icon: Icon, description, points } = soonSections[section];
  return (
    <>
      <AdminPageHeader title={title} description={description} />
      <AdminCard className="relative overflow-hidden px-6 py-14 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 left-1/2 size-80 -translate-x-1/2 rounded-full bg-[#ff5870]/10 blur-3xl"
        />
        <div className="relative mx-auto flex max-w-md flex-col items-center text-center">
          <span className={`flex size-14 items-center justify-center rounded-2xl text-white shadow-[0_10px_24px_rgba(255,88,112,0.3)] ${ADMIN_GRADIENT}`}>
            <Icon size={26} strokeWidth={1.8} />
          </span>
          <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#ff5870]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#ff5870]">
            <Sparkles size={12} /> Coming soon
          </span>
          <h2 className="mt-3 text-lg font-semibold">{title} is on the way</h2>
          <p className="mt-1.5 text-[13px] text-black/55 dark:text-white/55">
            We&apos;re building this section. Here&apos;s what it will do:
          </p>
          <ul className="mt-5 w-full space-y-2 text-left">
            {points.map((point) => (
              <li
                key={point}
                className="flex items-center gap-3 rounded-xl border border-black/[0.06] px-4 py-2.5 text-[13px] dark:border-white/10"
              >
                <Check size={15} className="shrink-0 text-[#22a559]" />
                {point}
              </li>
            ))}
          </ul>
          <Link href="/admin" className={`mt-7 ${adminButton.secondary}`}>
            <ArrowLeft size={15} /> Back to dashboard
          </Link>
        </div>
      </AdminCard>
    </>
  );
}
