"use client";

import Image from "next/image";
import {
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  Filter,
  Heart,
  Info,
  MapPin,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import toast from "react-hot-toast";
import { categories } from "@/lib/categories";
import { useDebounce } from "@/hooks/use-debounce";
import { apiDelete, apiGet, apiPost, errorMessage } from "@/lib/api-client";
import {
  categoryLabel,
  categoryValue,
  formatDuration,
  formatPlanDateTime,
  formatPlanWhen,
  paymentLabel,
  paymentOptions,
  planImage,
} from "@/lib/plans";
import type { PaymentSplit, PlanSummary } from "@/types";

const timeRanges: Record<string, [number, number] | null> = {
  "Any time": null,
  Morning: [5, 12],
  Afternoon: [12, 17],
  Evening: [17, 21],
  Night: [21, 5], // wraps past midnight
};

const dateRanges = ["Today", "Tomorrow", "This week", "Custom Date"] as const;
type DateRange = (typeof dateRanges)[number];

interface AppliedFilters {
  timeRange: string;
  dateRange: DateRange | null;
  customDate: string;
  payment: PaymentSplit | null;
}

const defaultFilters: AppliedFilters = { timeRange: "Any time", dateRange: null, customDate: "", payment: null };

/** Start/end of the chosen day range in the viewer's local time. */
function dateWindow(range: DateRange | null, customDate: string): { from?: Date; to?: Date } {
  const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  const today = startOfDay(new Date());
  switch (range) {
    case "Today":
      return { from: new Date(), to: addDays(today, 1) };
    case "Tomorrow":
      return { from: addDays(today, 1), to: addDays(today, 2) };
    case "This week":
      return { from: new Date(), to: addDays(today, 7) };
    case "Custom Date": {
      if (!customDate) return {};
      const day = new Date(`${customDate}T00:00:00`);
      return { from: day, to: addDays(day, 1) };
    }
    default:
      return {};
  }
}

// Animation timing - transition duration; dono cards isi duration me saath saath move karte hain
const TRANSITION_DURATION = 300;

type Direction = "left" | "right";
type Stage = "start" | "run";

interface Transition {
  direction: Direction;
  fromIndex: number;
  toIndex: number;
  stage: Stage;
}

interface SwipeFeedback {
  direction: Direction;
  id: number;
}

export default function DiscoverPage() {
  const [plans, setPlans] = useState<PlanSummary[] | null>(null);
  const [planIndex, setPlanIndex] = useState(0);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.trim(), 400);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [applied, setApplied] = useState<AppliedFilters>(defaultFilters);

  // Draft values inside the filter modal; they take effect on "Apply Filters".
  const [timeRange, setTimeRange] = useState(defaultFilters.timeRange);
  const [filterActivities, setFilterActivities] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState<DateRange | null>(defaultFilters.dateRange);
  const [customDate, setCustomDate] = useState(defaultFilters.customDate);
  const [paymentType, setPaymentType] = useState<PaymentSplit | null>(defaultFilters.payment);

  // Jab tak transition chal rahi hai, dono (outgoing + incoming) cards ek saath render hote hain
  const [transition, setTransition] = useState<Transition | null>(null);
  const [swipeFeedback, setSwipeFeedback] = useState<SwipeFeedback | null>(null);
  const isAnimating = transition !== null;

  const dragStartX = useRef<number | null>(null);
  const dragCurrentX = useRef(0);
  const feedbackId = useRef(0);
  // Skip/request calls still in flight; the feed is only refetched once they've landed.
  const pendingActions = useRef<Promise<unknown>[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState(0);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (selectedCategories.length) params.set("categories", selectedCategories.map(categoryValue).join(","));
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (applied.payment) params.set("payment", applied.payment);
    const { from, to } = dateWindow(applied.dateRange, applied.customDate);
    if (from) params.set("from", from.toISOString());
    if (to) params.set("to", to.toISOString());
    const hours = timeRanges[applied.timeRange];
    if (hours) {
      params.set("hourFrom", String(hours[0]));
      params.set("hourTo", String(hours[1]));
      params.set("tz", String(new Date().getTimezoneOffset()));
    }
    return params.toString();
  }, [selectedCategories, debouncedSearch, applied]);

  // Links like the footer's "Hiking" open /discover?category=Hiking (comma-separated for several).
  // Read once on mount (the URL isn't known while prerendering), before the first fetch.
  const [urlChecked, setUrlChecked] = useState(false);
  useEffect(() => {
    const fromUrl = (new URLSearchParams(window.location.search).get("category") ?? "")
      .split(",")
      .map((name) => categories.find((category) => category.label.toLowerCase() === name.trim().toLowerCase())?.label)
      .filter((label): label is string => !!label);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fromUrl.length) setSelectedCategories([...new Set(fromUrl)]);
    setUrlChecked(true);
  }, []);

  // Only the newest request may update the feed, so a slow older one can't overwrite fresh results.
  const latestRequest = useRef(0);

  const loadPlans = useCallback(async () => {
    const requestId = ++latestRequest.current;
    await Promise.allSettled(pendingActions.current);
    pendingActions.current = [];
    const result = await apiGet<PlanSummary[]>(`/api/discover?${query}`);
    if (requestId !== latestRequest.current) return;
    if (!result.success) {
      toast.error(errorMessage(result));
      setPlans([]);
      return;
    }
    setPlans(result.data);
    setPlanIndex(0);
    setTransition(null);
    setDragOffset(0);
  }, [query]);

  useEffect(() => {
    // Fetch-on-change: state is only set after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (urlChecked) void loadPlans();
  }, [loadPlans, urlChecked]);

  // Ran out of cards: ask for more (the server leaves out everything already swiped).
  const isExhausted = plans !== null && plans.length > 0 && planIndex >= plans.length && !transition;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isExhausted) void loadPlans();
  }, [isExhausted, loadPlans]);

  const restingPlan = plans?.[planIndex];

  // Empty feed: check whether skipped plans could be shown again.
  const [skippedCount, setSkippedCount] = useState(0);
  const deckEmpty = plans !== null && !restingPlan && !isExhausted && !transition;
  useEffect(() => {
    if (!deckEmpty) return;
    let cancelled = false;
    void apiGet<{ count: number }>("/api/discover/skips").then((result) => {
      if (!cancelled && result.success) setSkippedCount(result.data.count);
    });
    return () => {
      cancelled = true;
    };
  }, [deckEmpty, plans]);

  function startTransition(message: string, direction: Direction) {
    if (isAnimating || !restingPlan) return;
    const plan = restingPlan;

    const action = apiPost(`/api/plans/${plan.id}/${direction === "right" ? "request" : "skip"}`, {}).then((result) => {
      if (!result.success) toast.error(errorMessage(result));
      else if (direction === "right") toast.success(`Request sent to ${plan.organizer.firstName}`);
      else showUndoSkip(plan.id, action);
    });
    pendingActions.current.push(action);

    setSwipeFeedback({ direction, id: feedbackId.current++ });
    setTransition({
      direction,
      fromIndex: planIndex,
      toIndex: planIndex + 1,
      stage: "start",
    });
  }

  /** A skipped plan never comes back on its own, so offer a way back right away. */
  function showUndoSkip(planId: string, skipRequest: Promise<unknown>) {
    toast(
      (t) => (
        <span className="flex items-center gap-3 text-sm">
          Plan skipped
          <button
            type="button"
            onClick={async () => {
              toast.dismiss(t.id);
              await skipRequest;
              const result = await apiDelete(`/api/plans/${planId}/skip`);
              if (!result.success) {
                toast.error(errorMessage(result));
                return;
              }
              toast.success("Plan is back in your feed");
              void loadPlans();
            }}
            className="rounded-md bg-[#ff5870] px-2.5 py-1 text-xs font-semibold text-white hover:opacity-90"
          >
            Undo
          </button>
        </span>
      ),
      { duration: 5000 },
    );
  }

  async function restoreSkipped() {
    const result = await apiDelete<{ restored: number }>("/api/discover/skips");
    if (!result.success) {
      toast.error(errorMessage(result));
      return;
    }
    setSkippedCount(0);
    void loadPlans();
  }

  function openFilters() {
    setTimeRange(applied.timeRange);
    setDateRange(applied.dateRange);
    setCustomDate(applied.customDate);
    setPaymentType(applied.payment);
    setFilterActivities(selectedCategories);
    setIsFilterOpen(true);
  }

  function resetAllFilters() {
    setSelectedCategories([]);
    setApplied(defaultFilters);
    setSearch("");
  }

  // Step 1: outgoing card apni current jagah (ya drag position) par mount hoti hai,
  // aur incoming card back-slot par mount hoti hai - dono "start" stage me, bina transition ke.
  // Agle animation frame par dono ko ek saath "run" stage me le jaate hain taake unki
  // CSS transition SIMULTANEOUSLY fire ho - ek ja rahi nazar aaye, dosri aati howi.
  useEffect(() => {
    if (!transition || transition.stage !== "start") return;
    const frame = requestAnimationFrame(() => {
      setTransition((current) => (current ? { ...current, stage: "run" } : current));
    });
    return () => cancelAnimationFrame(frame);
  }, [transition]);

  useEffect(() => {
    if (!swipeFeedback) return;
    const timer = window.setTimeout(() => setSwipeFeedback(null), 700);
    return () => window.clearTimeout(timer);
  }, [swipeFeedback]);

  // Step 2: "run" stage khatam hone ke baad official planIndex commit kar dein
  useEffect(() => {
    if (!transition || transition.stage !== "run") return;
    const timer = window.setTimeout(() => {
      setPlanIndex(transition.toIndex);
      setTransition(null);
      setDragOffset(0);
    }, TRANSITION_DURATION);
    return () => window.clearTimeout(timer);
  }, [transition]);

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (isAnimating) return;
    // Pointer capture would swallow clicks on links/buttons (e.g. "Create a plan" in the empty deck).
    if ((event.target as HTMLElement).closest("a, button")) return;
    dragStartX.current = event.clientX;
    dragCurrentX.current = 0;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (dragStartX.current === null) return;
    dragCurrentX.current = event.clientX - dragStartX.current;
    setDragOffset(dragCurrentX.current);
  }

  function handlePointerUp() {
    if (dragStartX.current === null) return;

    const distance = dragCurrentX.current;
    dragStartX.current = null;
    setIsDragging(false);

    if (Math.abs(distance) < 80) {
      setDragOffset(0);
      return;
    }

    startTransition(distance < 0 ? "Plan skipped" : "Plan liked", distance < 0 ? "left" : "right");
  }

  // Back-slot (small preview) position jahan se incoming card grow hoke aati hai / jahan outgoing simat jaati hai
  function backSlotTransform(direction: Direction) {
    const x = direction === "left" ? 120 : -120;
    return `translate(-50%, -50%) translateX(${x}%) scale(0.85)`;
  }

  function exitTransform(direction: Direction) {
    const x = direction === "left" ? -120 : 120;
    const rotate = direction === "left" ? -6 : 6;
    return `translate(-50%, -50%) translateX(${x}%) scale(0.85) rotate(${rotate}deg)`;
  }

  let outgoingStyle: CSSProperties | null = null;
  let incomingStyle: CSSProperties | null = null;
  const restingStyle: CSSProperties = {
    transform: `translate(-50%, -50%) translateX(${dragOffset}px) rotate(${dragOffset / 20}deg)`,
    transition: isDragging ? "none" : "transform 300ms ease-out",
  };

  if (transition) {
    const { direction, stage } = transition;
    outgoingStyle = {
      transform:
        stage === "start"
          ? `translate(-50%, -50%) translateX(${dragOffset}px) rotate(${dragOffset / 20}deg)`
          : exitTransform(direction),
      opacity: stage === "start" ? 1 : 0,
      transition: stage === "start" ? "none" : "transform 300ms ease-out, opacity 300ms ease-out",
      zIndex: 10,
    };
    incomingStyle = {
      transform: stage === "start" ? backSlotTransform(direction) : "translate(-50%, -50%) translateX(0) scale(1) rotate(0deg)",
      opacity: 1,
      transition: stage === "start" ? "none" : "transform 300ms ease-out",
      zIndex: 20,
    };
  }

  const activeDirection = transition?.direction;

  return (
    <>
      <div className="w-full px-6 pb-6 sm:px-10 sm:pb-8 lg:px-16 xl:px-24">
        <div className="flex flex-col gap-4 sm:flex-row">
          <label className="flex h-12 flex-1 items-center gap-3 rounded-md border border-black/30 px-4 text-black/70 dark:border-white/50 dark:text-white/70">
            <Search size={19} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search plans, places or cities"
              className="w-full bg-transparent text-base text-black placeholder-black/40 outline-none dark:text-white dark:placeholder-white/60"
            />
          </label>
          <button
            type="button"
            onClick={openFilters}
            className="flex h-12 items-center justify-center gap-2 rounded-md border border-black/30 px-5 text-base text-black/70 hover:border-[#ff6670] hover:text-black dark:border-white/50 dark:text-white/80 dark:hover:text-white"
          >
            <Filter size={15} />
            Filter
            <ChevronDown size={13} />
          </button>
        </div>

        <div className="mt-5 flex gap-3 overflow-x-auto pb-2">
          {categories.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              onClick={() =>
                setSelectedCategories((current) =>
                  current.length === 1 && current[0] === label ? [] : [label],
                )
              }
              className={`flex shrink-0 items-center gap-2 rounded-md border px-4 py-2.5 text-sm transition-colors ${
                selectedCategories.includes(label)
                  ? "border-[#ff5870] bg-[#ff5870] text-white"
                  : "border-black/10 bg-black/[0.03] text-black/70 hover:border-black/30 dark:border-white/20 dark:bg-white/[0.08] dark:text-white/75 dark:hover:border-white/50"
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        <div id="discover" className="mt-10 grid gap-12 lg:min-h-[calc(100vh-15rem)] lg:grid-cols-[0.85fr_1.15fr] lg:items-center xl:gap-20">
          <section>
            <h1 className="text-3xl font-semibold sm:text-4xl">Simple Swipe-Based Discovery</h1>
            <p className="mt-3 max-w-xl text-base text-black/60 dark:text-white/60">
              Find plans that match your interests, one swipe at a time.
            </p>

            <div className="mt-8 max-w-xl space-y-6">
              <Instruction icon={<X size={15} />} title="Swipe Left to Cancel">
                Skip plans that do not match your interests and move to the next option instantly.
              </Instruction>
              <Instruction icon={<Heart size={15} />} title="Swipe Right to Like">
                Send a request to join plans you are genuinely interested in.
              </Instruction>
              <Instruction icon={<Info size={15} />} title="Tap to View Details">
                Review the date, time, location and payment arrangement.
              </Instruction>
            </div>
          </section>

          <section
            id="plans"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => {
              dragStartX.current = null;
              setIsDragging(false);
              setDragOffset(0);
            }}
            className="relative mx-auto h-[460px] w-full max-w-[720px] touch-pan-y select-none overflow-hidden cursor-grab active:cursor-grabbing"
          >
            {plans?.[planIndex + 1] && (
              <div
                className={`absolute right-0 top-24 h-64 w-44 overflow-hidden rounded-xl transition-all duration-300 sm:h-80 sm:w-56 ${
                  activeDirection === "left" ? "scale-90 opacity-30" : "opacity-70"
                }`}
              >
                <CrossfadeImage src={planImage(plans[planIndex + 1])} alt="Next plan" />
              </div>
            )}
            {plans?.[planIndex + 2] && (
              <div
                className={`absolute left-2 top-32 h-60 w-40 overflow-hidden rounded-xl transition-all duration-300 sm:h-72 sm:w-48 ${
                  activeDirection === "right" ? "scale-90 opacity-30" : "opacity-50"
                }`}
              >
                <CrossfadeImage src={planImage(plans[planIndex + 2])} alt="Previous plan" />
              </div>
            )}

            {transition && plans ? (
              <>
                {plans[transition.fromIndex] && (
                  <PlanCard
                    keyId={transition.fromIndex}
                    plan={plans[transition.fromIndex]}
                    style={outgoingStyle!}
                    onSkip={() => {}}
                    onLike={() => {}}
                    onInfo={() => setIsDetailsOpen(true)}
                    actionsDisabled
                    infoDisabled={false}
                  />
                )}
                {plans[transition.toIndex] && (
                  <PlanCard
                    keyId={transition.toIndex}
                    plan={plans[transition.toIndex]}
                    style={incomingStyle!}
                    onSkip={() => {}}
                    onLike={() => {}}
                    onInfo={() => setIsDetailsOpen(true)}
                    actionsDisabled
                    infoDisabled={false}
                  />
                )}
              </>
            ) : restingPlan ? (
              <PlanCard
                keyId={planIndex}
                plan={restingPlan}
                style={restingStyle}
                onSkip={() => startTransition("Plan skipped", "left")}
                onLike={() => startTransition("Plan liked", "right")}
                onInfo={() => setIsDetailsOpen(true)}
                actionsDisabled={isAnimating}
                infoDisabled={false}
              />
            ) : (
              <EmptyDeck
                isLoading={plans === null || isExhausted}
                hasFilters={selectedCategories.length > 0 || !!debouncedSearch || applied !== defaultFilters}
                onReset={resetAllFilters}
                skippedCount={skippedCount}
                onRestoreSkipped={restoreSkipped}
              />
            )}

            {swipeFeedback && (
              <div
                key={swipeFeedback.id}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-7 z-30 flex justify-center discover-swipe-feedback"
              >
                <span
                  className={`flex size-16 items-center justify-center rounded-full shadow-2xl ${
                    swipeFeedback.direction === "left"
                      ? "bg-white text-[#ff6670]"
                      : "bg-[#ff6670] text-white"
                  }`}
                >
                  {swipeFeedback.direction === "left" ? (
                    <X size={34} strokeWidth={2.5} />
                  ) : (
                    <Heart size={32} fill="currentColor" strokeWidth={2.5} />
                  )}
                </span>
              </div>
            )}
          </section>
        </div>
      </div>

      {isFilterOpen && (
        <div
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsFilterOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-title"
            onMouseDown={(event) => event.stopPropagation()}
            className="max-h-[calc(100vh-2rem)] w-full max-w-[570px] overflow-y-auto rounded-xl border border-[#ff5870]/80 bg-white p-5 text-black shadow-2xl dark:bg-[#070707] dark:text-white sm:p-6"
          >
            <div className="flex items-start justify-between border-b border-black/10 pb-4 dark:border-white/25">
              <div>
                <h2 id="filter-title" className="text-2xl font-semibold">Find the perfect plan</h2>
                <p className="mt-1 text-sm text-black/60 dark:text-white/60">Filter and join dates that match your vibe</p>
              </div>
              <button
                type="button"
                aria-label="Close filter modal"
                onClick={() => setIsFilterOpen(false)}
                className="text-2xl leading-none text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
              >
                ×
              </button>
            </div>

            <FilterSection title="Time Range">
              <div className="relative">
                <Clock3 className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-black/60 dark:text-white/70" size={18} />
                <select
                  value={timeRange}
                  onChange={(event) => setTimeRange(event.target.value)}
                  className="h-12 w-full appearance-none rounded-lg border border-black/30 bg-transparent pl-11 pr-10 text-sm text-black outline-none focus:border-[#ff6670] dark:border-white/50 dark:text-white"
                >
                  {Object.keys(timeRanges).map((range) => (
                    <option key={range} className="bg-white dark:bg-[#111]">
                      {range}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-black/60 dark:text-white/70" size={16} />
              </div>
            </FilterSection>

            <FilterSection title="Choose Activity">
              <div className="flex flex-wrap gap-2">
                {categories.map(({ label, icon: Icon }) => {
                  const selected = filterActivities.includes(label);
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        setFilterActivities((current) =>
                          selected ? current.filter((item) => item !== label) : [...current, label],
                        );
                      }}
                      className={`flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm transition-colors ${
                        selected
                          ? "border-[#ff5870] bg-[#ff5870] text-white"
                          : "border-black/30 bg-transparent text-black/70 hover:border-black dark:border-white/50 dark:text-white/75 dark:hover:border-white"
                      }`}
                    >
                      <Icon size={15} />
                      {label}
                    </button>
                  );
                })}
              </div>
            </FilterSection>

            <FilterSection title="Date Range">
              <div className="flex flex-wrap gap-2">
                {dateRanges.map((date) => (
                  <button
                    key={date}
                    type="button"
                    onClick={() => setDateRange((current) => (current === date ? null : date))}
                    className={`flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm transition-colors ${
                      dateRange === date
                        ? "border-[#ff5870] bg-[#ff5870] text-white"
                        : "border-black/30 text-black/70 hover:border-black dark:border-white/50 dark:text-white/75 dark:hover:border-white"
                    }`}
                  >
                    <CalendarDays size={14} />
                    {date}
                  </button>
                ))}
              </div>
              {dateRange === "Custom Date" && (
                <input
                  type="date"
                  value={customDate}
                  onChange={(event) => setCustomDate(event.target.value)}
                  aria-label="Custom date"
                  className="mt-3 h-11 w-full rounded-lg border border-black/30 bg-transparent px-3 text-sm outline-none focus:border-[#ff6670] [color-scheme:light] dark:border-white/50 dark:[color-scheme:dark]"
                />
              )}
            </FilterSection>

            <FilterSection title="Payment Type">
              <div className="grid grid-cols-2 gap-3 text-sm text-black/70 dark:text-white/70 sm:grid-cols-4">
                {paymentOptions.map(({ value, label }) => {
                  const selected = paymentType === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPaymentType(selected ? null : value)}
                      className="flex items-center gap-2 text-left hover:text-black dark:hover:text-white"
                    >
                      <span
                        className={`flex size-4 items-center justify-center rounded-sm border ${
                          selected ? "border-[#56b957] bg-[#56b957] text-black" : "border-black/30 dark:border-white/40"
                        }`}
                      >
                        {selected && <Check size={12} strokeWidth={3} />}
                      </span>
                      {label}
                    </button>
                  );
                })}
              </div>
            </FilterSection>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setTimeRange(defaultFilters.timeRange);
                  setFilterActivities([]);
                  setDateRange(defaultFilters.dateRange);
                  setCustomDate(defaultFilters.customDate);
                  setPaymentType(defaultFilters.payment);
                }}
                className="h-12 rounded-lg border border-black/30 text-sm font-semibold text-black hover:bg-black/5 dark:border-white/60 dark:text-white dark:hover:bg-white/10"
              >
                Reset all
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategories(filterActivities);
                  const next = { timeRange, dateRange, customDate, payment: paymentType };
                  const isDefault = (Object.keys(defaultFilters) as (keyof AppliedFilters)[]).every(
                    (key) => next[key] === defaultFilters[key],
                  );
                  setApplied(isDefault ? defaultFilters : next);
                  setIsFilterOpen(false);
                }}
                className="h-12 rounded-lg bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-sm font-semibold text-white hover:opacity-90"
              >
                Apply Filters
              </button>
            </div>
          </section>
        </div>
      )}

      {isDetailsOpen && restingPlan && (
        <PlanDetailsModal plan={restingPlan} onClose={() => setIsDetailsOpen(false)} />
      )}
    </>
  );
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4">
      <h3 className="mb-2 text-base font-medium text-black dark:text-white">{title}</h3>
      {children}
    </section>
  );
}

function PlanDetailsModal({ plan, onClose }: { plan: PlanSummary; onClose: () => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Shown to the organizer as "Views".
  useEffect(() => {
    void apiPost(`/api/plans/${plan.id}/view`);
  }, [plan.id]);

  const duration = formatDuration(plan.durationMinutes);
  const details = [
    ["Area:", plan.city],
    ["Date & Time:", formatPlanDateTime(plan.startsAt)],
    ...(duration ? [["Duration:", duration]] : []),
    ["Payment:", paymentLabel(plan.paymentSplit)],
    ...(plan.dressCode ? [["Dress code:", plan.dressCode]] : []),
    ["Exact venue:", "Shared after you match"],
  ];

  return (
    <div
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm transition-opacity duration-250 ease-out ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-details-title"
        onMouseDown={(event) => event.stopPropagation()}
        className={`max-h-[calc(100vh-2rem)] w-full max-w-[540px] overflow-y-auto rounded-xl border border-[#ff5870] bg-white p-5 text-black shadow-2xl transition-all duration-250 ease-out dark:bg-[#050505] dark:text-white sm:p-6 ${
          visible ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-95 opacity-0"
        }`}
      >
        <div className="flex items-start justify-between border-b border-black/10 pb-4 dark:border-white/20">
          <div>
            <h2 id="plan-details-title" className="text-2xl font-semibold">
              {plan.title}
            </h2>
            <p className="mt-2 text-base font-medium text-black/80 dark:text-white/90">
              {categoryLabel(plan.category)} – {formatPlanWhen(plan.startsAt)} {plan.city}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close plan details"
            onClick={onClose}
            className="text-2xl leading-none text-black/70 hover:text-black dark:text-white/80 dark:hover:text-white"
          >
            ×
          </button>
        </div>

        <p className="mt-5 text-sm leading-6 text-black/70 dark:text-white/80">{plan.description}</p>
        <p className="mt-2 text-xs text-black/50 dark:text-white/50">
          Hosted by {plan.organizer.firstName}, {plan.organizerAge}
        </p>

        <div className="mt-5 space-y-3 border-t border-black/10 pt-4 dark:border-white/25">
          {details.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-4 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Check size={17} className="text-[#4ed36b]" />
                {label}
              </span>
              <span className="text-right text-black/70 dark:text-white/80">{value}</span>
            </div>
          ))}
        </div>

        {plan.photos.length > 0 && (
          <div className="mt-5 grid grid-cols-3 gap-3">
            {plan.photos.map((photo, index) => (
              <div key={photo.publicId} className="relative h-24 overflow-hidden rounded-md sm:h-28">
                <Image src={photo.url} alt={`Plan photo ${index + 1}`} fill sizes="180px" className="object-cover" />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function EmptyDeck({
  isLoading,
  hasFilters,
  onReset,
  skippedCount,
  onRestoreSkipped,
}: {
  isLoading: boolean;
  hasFilters: boolean;
  onReset: () => void;
  skippedCount: number;
  onRestoreSkipped: () => void;
}) {
  return (
    <div className="absolute left-1/2 top-1/2 flex h-[410px] w-64 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-black/20 p-6 text-center dark:border-white/25 sm:h-[430px] sm:w-72">
      {isLoading ? (
        <p className="text-sm text-black/50 dark:text-white/50">Finding plans...</p>
      ) : (
        <>
          <p className="text-base font-semibold">No more plans right now</p>
          <p className="text-sm text-black/60 dark:text-white/60">
            {hasFilters ? "Try different filters, or check back later." : "Check back later, or start your own."}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={onReset}
              className="mt-2 rounded-md border border-black/20 px-4 py-2 text-sm font-semibold hover:bg-black/5 dark:border-white/25 dark:hover:bg-white/10"
            >
              Clear filters
            </button>
          ) : (
            <Link
              href="/plan/create-my-plan"
              className="mt-2 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Create a plan
            </Link>
          )}
          {skippedCount > 0 && (
            <button
              type="button"
              onClick={onRestoreSkipped}
              className="text-xs font-medium text-black/60 underline underline-offset-4 hover:text-black dark:text-white/60 dark:hover:text-white"
            >
              Show {skippedCount} skipped plan{skippedCount === 1 ? "" : "s"} again
            </button>
          )}
          <p className="mt-1 text-[11px] leading-4 text-black/40 dark:text-white/40">
            Your own plans and plans you&apos;ve asked to join don&apos;t appear here.{" "}
            <Link href="/plan/my-plan" className="underline underline-offset-2 hover:text-black dark:hover:text-white">
              See My Plans
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

function CrossfadeImage({ src, alt }: { src: string; alt: string }) {
  // Har layer ek image hai (purani + nayi). Jab src badalta hai, ek nayi layer
  // opacity 0 par mount hoti hai, phir agle frame par opacity 1 tak animate hoti hai,
  // aur purani layer (jo pehle se opacity 1 par thi) 0 tak fade ho jaati hai. Transition
  // khatam hone ke baad purani layers hata di jaati hain.
  const [layers, setLayers] = useState<{ key: number; src: string; visible: boolean }[]>([
    { key: 0, src, visible: true },
  ]);
  const nextKey = useRef(1);

  useEffect(() => {
    setLayers((prev) => {
      const last = prev[prev.length - 1];
      if (last.src === src) return prev;
      return [...prev, { key: nextKey.current++, src, visible: false }];
    });
  }, [src]);

  useEffect(() => {
    if (layers.length < 2) return;
    const frame = requestAnimationFrame(() => {
      setLayers((prev) => prev.map((layer, index) => ({ ...layer, visible: index === prev.length - 1 })));
    });
    const cleanup = window.setTimeout(() => {
      setLayers((prev) => prev.slice(-1));
    }, 320);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(cleanup);
    };
  }, [layers.length]);

  return (
    <div className="relative h-full w-full">
      {layers.map((layer) => (
        <div
          key={layer.key}
          className="absolute inset-0 transition-opacity duration-300 ease-out"
          style={{ opacity: layer.visible ? 1 : 0 }}
        >
          <Image src={layer.src} alt={alt} fill sizes="224px" className="object-cover" />
        </div>
      ))}
    </div>
  );
}

function PlanCard({
  keyId,
  plan,
  style,
  onSkip,
  onLike,
  onInfo,
  actionsDisabled,
  infoDisabled = false,
}: {
  keyId: number;
  plan: PlanSummary;
  style: CSSProperties;
  onSkip: () => void;
  onLike: () => void;
  onInfo: () => void;
  actionsDisabled: boolean;
  infoDisabled?: boolean;
}) {
  return (
    <article
      key={keyId}
      aria-label={`Discovery plan: ${plan.title}`}
      style={style}
      className="absolute left-1/2 top-1/2 h-[410px] w-64 overflow-hidden rounded-2xl border border-white/10 bg-[#161616] text-white shadow-2xl sm:h-[430px] sm:w-72"
    >
      <div className="relative h-full">
        <Image src={planImage(plan)} alt={plan.title} fill sizes="288px" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
        <div className="absolute inset-x-4 bottom-4">
          <span className="rounded-full bg-[#ff6870] px-2.5 py-1.5 text-xs font-semibold text-white">
            {categoryLabel(plan.category)}
          </span>
          <h2 className="mt-3 text-base font-semibold">
            {plan.organizer.firstName}, {plan.organizerAge}
          </h2>
          <p className="mt-1 text-sm text-white/90">{plan.title}</p>
          <p className="mt-2 flex items-center gap-1 text-xs text-white/75">
            <span>◷</span> {formatPlanWhen(plan.startsAt)}
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-white/75">
            <MapPin size={13} /> {plan.city}
          </p>
          <div className="mt-3 flex justify-between">
            <button
              type="button"
              aria-label="Skip plan"
              onClick={onSkip}
              onPointerDown={(event) => event.stopPropagation()}
              disabled={actionsDisabled}
              className="flex size-9 items-center justify-center rounded-full border border-white/50 text-white hover:bg-white/10 disabled:opacity-50"
            >
              <X size={15} />
            </button>
            <button
              type="button"
              aria-label="View plan details"
              onClick={onInfo}
              onPointerDown={(event) => event.stopPropagation()}
              disabled={infoDisabled}
              className="flex size-9 items-center justify-center rounded-full border border-white/50 text-white hover:bg-white/10 disabled:opacity-50"
            >
              <Info size={15} />
            </button>
            <button
              type="button"
              aria-label="Like plan"
              onClick={onLike}
              onPointerDown={(event) => event.stopPropagation()}
              disabled={actionsDisabled}
              className="flex size-9 items-center justify-center rounded-full bg-[#ff6670] text-white hover:opacity-90 disabled:opacity-50"
            >
              <Heart size={15} fill="currentColor" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function Instruction({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-black/10 pb-4 dark:border-white/20">
      <h2 className="flex items-center gap-2 text-sm font-medium">
        <span className="flex size-5 items-center justify-center rounded bg-black/10 dark:bg-white/20">{icon}</span>
        {title}
      </h2>
      <p className="mt-1 pl-7 text-xs leading-5 text-black/60 dark:text-white/60">{children}</p>
    </div>
  );
}
