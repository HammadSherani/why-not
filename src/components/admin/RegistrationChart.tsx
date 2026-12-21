"use client";

import { useEffect, useRef, useState } from "react";
import { AdminCard } from "@/components/admin/ui";
import type { AdminRange } from "@/types";

const HEIGHT = 220;
const PAD = { top: 12, right: 8, bottom: 34, left: 40 };
const TICKS = 4;

/** Rounds the top of the y-axis up to a friendly number, so ticks read 0, 25, 50, 75, 100. */
function niceMax(max: number) {
  if (max <= 4) return 4;
  const rough = max / TICKS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough)!;
  return step * TICKS;
}

const parseDay = (date: string) => new Date(`${date}T00:00:00`);

function xLabel(date: string, days: AdminRange) {
  const day = parseDay(date);
  return days === 7
    ? day.toLocaleDateString("en-US", { weekday: "short" })
    : day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function RegistrationChart({
  points,
  days,
  onDaysChange,
  loading,
}: {
  points: { date: string; count: number }[] | undefined;
  days: AdminRange;
  onDaysChange: (days: AdminRange) => void;
  loading?: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const data = points ?? [];
  const total = data.reduce((sum, point) => sum + point.count, 0);
  const max = niceMax(Math.max(0, ...data.map((point) => point.count)));
  const plotWidth = Math.max(0, width - PAD.left - PAD.right);
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;
  const x = (index: number) => PAD.left + (data.length <= 1 ? plotWidth / 2 : (index / (data.length - 1)) * plotWidth);
  const y = (count: number) => PAD.top + plotHeight - (count / max) * plotHeight;

  const line = data.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(point.count).toFixed(1)}`).join(" ");
  const area = data.length ? `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z` : "";

  // About 7 labels whatever the range.
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));

  function handleMove(event: React.PointerEvent<SVGSVGElement>) {
    if (!data.length || !plotWidth) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left - PAD.left) / plotWidth;
    setHover(Math.min(data.length - 1, Math.max(0, Math.round(ratio * (data.length - 1)))));
  }

  const hovered = hover !== null ? data[hover] : null;

  return (
    <AdminCard className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">User Registration</h2>
          <p className="mt-1 text-[13px] text-black/60 dark:text-white/60">
            New sign-ups over time{points ? ` · ${total.toLocaleString("en-US")} in the last ${days} days` : ""}
          </p>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Chart period">
          {([7, 30, 90] as AdminRange[]).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={days === option}
              onClick={() => onDaysChange(option)}
              className={`h-8 rounded-lg border px-3 text-[13px] transition-colors ${
                days === option
                  ? "border-[#ff5870] bg-[#ff5870]/[0.06] font-medium text-[#ff5870]"
                  : "border-black/15 hover:border-black/40 dark:border-white/20 dark:hover:border-white/50"
              }`}
            >
              {option} Days
            </button>
          ))}
        </div>
      </div>

      <div ref={wrapRef} className="relative mt-6 h-[250px]">
        {loading && !points ? (
          <div className="h-full animate-pulse rounded-xl bg-black/[0.04] dark:bg-white/[0.05]" />
        ) : (
          width > 0 && (
            <svg
              width={width}
              height={HEIGHT}
              role="img"
              aria-label={`${total} sign-ups in the last ${days} days`}
              onPointerMove={handleMove}
              onPointerLeave={() => setHover(null)}
              className="overflow-visible"
            >
              {Array.from({ length: TICKS + 1 }, (_, tick) => {
                const value = (max / TICKS) * tick;
                return (
                  <g key={tick}>
                    <line
                      x1={PAD.left}
                      x2={width - PAD.right}
                      y1={y(value)}
                      y2={y(value)}
                      strokeDasharray="4 6"
                      className="stroke-black/15 dark:stroke-white/15"
                    />
                    <text x={0} y={y(value) + 4} className="fill-black/55 text-[11px] dark:fill-white/55">
                      {Number.isInteger(value) ? value : value.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              <path d={area} className="fill-[#fde6e5] dark:fill-[#ff5870]/20" />
              <path d={line} fill="none" strokeWidth={1.5} className="stroke-[#ff8f84]/70" />

              {data.map((point, index) =>
                index % labelEvery === 0 || (days === 7 && index === data.length - 1) ? (
                  <text
                    key={point.date}
                    x={x(index)}
                    y={HEIGHT - 6}
                    textAnchor={index === 0 ? "start" : index === data.length - 1 ? "end" : "middle"}
                    className="fill-black/55 text-[11px] dark:fill-white/55"
                  >
                    {xLabel(point.date, days)}
                  </text>
                ) : null,
              )}

              {hovered && hover !== null && (
                <g pointerEvents="none">
                  <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={y(0)} strokeDasharray="3 4" className="stroke-[#ff5870]/50" />
                  <circle cx={x(hover)} cy={y(hovered.count)} r={5} className="fill-[#ff5870] stroke-white dark:stroke-[#121212]" strokeWidth={2} />
                </g>
              )}
            </svg>
          )
        )}

        {hovered && hover !== null && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-[#111] px-3 py-1.5 text-xs text-white shadow-lg dark:bg-white dark:text-black"
            style={{ left: x(hover), top: y(hovered.count) - 10 }}
          >
            <span className="font-semibold">{hovered.count}</span> sign-up{hovered.count === 1 ? "" : "s"} ·{" "}
            {parseDay(hovered.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
          </div>
        )}
      </div>
    </AdminCard>
  );
}
