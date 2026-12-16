"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CalendarDays, Clock3 } from "lucide-react";
import {
  dateProblem,
  formatDateText,
  formatTimeText,
  from24h,
  isoToText,
  parseDateText,
  to24h,
  toIsoDate,
  type Period,
} from "@/lib/date-input";
import { cn } from "@/lib/utils";

export { toIsoDate };

// Typeable date and time fields. Native <input type="date|time"> only takes digits segment by
// segment (click "dd", type, it jumps on), which reads as "can't type". These are plain text
// fields with auto-formatting, plus an icon that opens the browser's own picker.

/** Opens the hidden native picker; older browsers without showPicker get a focus instead. */
function openPicker(input: HTMLInputElement | null) {
  if (!input) return;
  try {
    input.showPicker();
  } catch {
    input.focus();
    input.click();
  }
}

function Shell({
  icon,
  error,
  errorId,
  children,
}: {
  icon: ReactNode;
  error?: string;
  errorId: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div
        className={cn(
          "relative flex h-12 items-center gap-3 rounded-md border px-4 transition-colors",
          error
            ? "border-[#ff5870] focus-within:border-[#ff5870]"
            : "border-black/30 focus-within:border-[#ff6670] dark:border-white/50"
        )}
      >
        {icon}
        {children}
      </div>
      {error && (
        <p id={errorId} role="alert" className="animate-fade-up mt-1.5 text-xs text-[#e0435a]">
          {error}
        </p>
      )}
    </div>
  );
}

const iconButton =
  "shrink-0 rounded text-black/40 transition-colors hover:text-[#ff5870] focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#ff6670] dark:text-white/50";
const textInput =
  "w-full min-w-0 bg-transparent text-sm text-black outline-none placeholder:text-black/35 dark:text-white dark:placeholder:text-white/35";
// Kept in the layout (not display:none) so the browser can anchor its picker to it.
const hiddenNative = "pointer-events-none absolute bottom-0 left-4 h-px w-px opacity-0";

// ─── Date ─────────────────────────────────────────────────────────────────────

interface DateInputProps {
  id?: string;
  /** "YYYY-MM-DD", or "" while empty or not a valid date. */
  value: string;
  onChange: (iso: string) => void;
  /** Earliest / latest allowed date, "YYYY-MM-DD". */
  min?: string;
  max?: string;
  /** An error from the form (e.g. "Please add a date"); the field's own checks come first. */
  error?: string;
}

export function DateInput({ id, value, onChange, min, max, error }: DateInputProps) {
  const [text, setText] = useState(() => isoToText(value));
  const [blurred, setBlurred] = useState(false);
  const nativeRef = useRef<HTMLInputElement>(null);
  const errorId = useId();

  // Follow outside changes (e.g. the form was reset) without fighting the user's typing.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setText((current) => (parseDateText(current) && toIsoDate(parseDateText(current)!) === value) || !value ? current : isoToText(value));
  }, [value]);

  function update(next: string) {
    setText(next);
    const date = next.length === 10 && !dateProblem(next, min, max) ? parseDateText(next) : null;
    onChange(date ? toIsoDate(date) : "");
  }

  // Complete-but-wrong dates are flagged at once; half-typed ones only after leaving the field.
  const ownError = text.length === 10 || (blurred && text) ? dateProblem(text, min, max) : null;
  const shownError = ownError ?? error;

  return (
    <Shell
      error={shownError ?? undefined}
      errorId={errorId}
      icon={
        <button type="button" onClick={() => openPicker(nativeRef.current)} aria-label="Open calendar" className={iconButton}>
          <CalendarDays size={17} />
        </button>
      }
    >
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD/MM/YYYY"
        maxLength={10}
        value={text}
        onChange={(event) => update(formatDateText(event.target.value))}
        onBlur={() => setBlurred(true)}
        onFocus={() => setBlurred(false)}
        aria-invalid={!!shownError}
        aria-describedby={shownError ? errorId : undefined}
        className={textInput}
      />
      <input
        ref={nativeRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          setBlurred(true);
          update(isoToText(event.target.value));
        }}
        className={cn(hiddenNative, "[color-scheme:light] dark:[color-scheme:dark]")}
      />
    </Shell>
  );
}

// ─── Time ─────────────────────────────────────────────────────────────────────

interface TimeInputProps {
  id?: string;
  /** "HH:MM" 24-hour, or "" while empty or invalid. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

export function TimeInput({ id, value, onChange, error }: TimeInputProps) {
  const initial = from24h(value);
  const [text, setText] = useState(initial?.text ?? "");
  const [period, setPeriod] = useState<Period>(initial?.period ?? "PM");
  const [blurred, setBlurred] = useState(false);
  const nativeRef = useRef<HTMLInputElement>(null);
  const errorId = useId();

  function commit(nextText: string, nextPeriod: Period) {
    const parsed = nextText.length === 5 ? to24h(nextText, nextPeriod) : null;
    // 24-hour input like "17:30" is shown back as 05:30 PM.
    if (parsed && parsed.period !== nextPeriod) {
      const shown = from24h(parsed.value)!;
      setText(shown.text);
      setPeriod(shown.period);
    } else {
      setText(nextText);
      setPeriod(nextPeriod);
    }
    onChange(parsed?.value ?? "");
  }

  const ownError =
    (text.length === 5 || (blurred && text)) && !to24h(text.padEnd(5, "_"), period)
      ? "Enter a valid time, e.g. 07:30"
      : null;
  const shownError = ownError ?? error;

  return (
    <Shell
      error={shownError ?? undefined}
      errorId={errorId}
      icon={
        <button type="button" onClick={() => openPicker(nativeRef.current)} aria-label="Open time picker" className={iconButton}>
          <Clock3 size={17} />
        </button>
      }
    >
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="HH:MM"
        maxLength={5}
        value={text}
        onChange={(event) => commit(formatTimeText(event.target.value), period)}
        onBlur={() => setBlurred(true)}
        onFocus={() => setBlurred(false)}
        aria-invalid={!!shownError}
        aria-describedby={shownError ? errorId : undefined}
        className={textInput}
      />
      <div role="group" aria-label="AM or PM" className="flex shrink-0 overflow-hidden rounded-md border border-black/15 text-[11px] font-semibold dark:border-white/20">
        {(["AM", "PM"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={period === option}
            onClick={() => commit(text, option)}
            className={cn(
              "px-2 py-1 transition-colors",
              period === option
                ? "bg-gradient-to-r from-[#ff5870] to-[#ff7651] text-white"
                : "text-black/50 hover:text-black dark:text-white/50 dark:hover:text-white"
            )}
          >
            {option}
          </button>
        ))}
      </div>
      <input
        ref={nativeRef}
        type="time"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        onChange={(event) => {
          const shown = from24h(event.target.value);
          if (!shown) return;
          setBlurred(true);
          commit(shown.text, shown.period);
        }}
        className={cn(hiddenNative, "[color-scheme:light] dark:[color-scheme:dark]")}
      />
    </Shell>
  );
}
