"use client";

import { CalendarCheck, ChevronDown } from "lucide-react";
import { AdminMenu } from "@/components/admin/controls";
import type { AdminRange } from "@/types";

const options: AdminRange[] = [7, 30, 90];

/** "Last 30 days" dropdown that sets the period the stat cards compare against. */
export default function RangeSelect({ value, onChange }: { value: AdminRange; onChange: (range: AdminRange) => void }) {
  return (
    <AdminMenu
      label="Period"
      heading="Compare with"
      actions={options.map((option) => ({
        label: `Last ${option} days`,
        selected: option === value,
        onSelect: () => onChange(option),
      }))}
      trigger={({ open, toggle }) => (
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={toggle}
          className="flex h-9 items-center gap-2 rounded-lg border border-black/15 bg-white px-3.5 text-[13px] font-medium transition-colors hover:bg-black/[0.03] dark:border-white/15 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
        >
          <CalendarCheck size={16} strokeWidth={1.8} className="text-black/60 dark:text-white/60" />
          Last {value} days
          <ChevronDown size={15} className={`text-black/60 transition-transform dark:text-white/60 ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    />
  );
}
