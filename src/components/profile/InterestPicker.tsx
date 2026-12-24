"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import { iconFor } from "@/lib/icon-for";
import { interestNameError, INTEREST_MAX, INTEREST_NAME_MAX, PROFILE_INTERESTS } from "@/lib/profile-interests";

interface InterestPickerProps {
  value: string[];
  onChange: (interests: string[]) => void;
  invalid?: boolean;
  /** Use "light" inside always-light cards (like profile-setup) so dark theme classes don't wash out text. */
  surface?: "light" | "auto";
}

export default function InterestPicker({ value, onChange, invalid, surface = "auto" }: InterestPickerProps) {
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherValue, setOtherValue] = useState("");
  const [otherError, setOtherError] = useState<string>();
  const known = new Set(PROFILE_INTERESTS.map(({ name }) => name.toLowerCase()));
  const customInterests = value.filter((name) => !known.has(name.toLowerCase()));
  const atLimit = value.length >= INTEREST_MAX;

  function toggle(name: string) {
    const existing = value.find((item) => item.toLowerCase() === name.toLowerCase());
    if (existing) {
      onChange(value.filter((item) => item.toLowerCase() !== name.toLowerCase()));
      setOtherError(undefined);
    } else if (value.length < INTEREST_MAX) {
      onChange([...value, name]);
      setOtherError(undefined);
    }
  }

  function addOther() {
    const name = otherValue.trim();
    const error = interestNameError(name);
    if (error) {
      setOtherError(error);
      return;
    }
    if (value.some((item) => item.toLowerCase() === name.toLowerCase())) {
      setOtherError("You already added that interest");
      return;
    }
    if (value.length >= INTEREST_MAX) {
      setOtherError(`Choose up to ${INTEREST_MAX} interests`);
      return;
    }
    const builtIn = PROFILE_INTERESTS.find((item) => item.name.toLowerCase() === name.toLowerCase());
    const next = [...value, builtIn ? builtIn.name : name];
    onChange(next);
    setOtherValue("");
    setOtherError(undefined);
    if (next.length >= INTEREST_MAX) setOtherOpen(false);
  }

  function handleOtherKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    event.stopPropagation();
    addOther();
  }

  const unselectedClass =
    surface === "light"
      ? "border-[#d2d2d2] bg-[#f7f7f7] text-[#303030] hover:border-[#ff5870] hover:bg-[#fff1f2]"
      : "border-[#d2d2d2] bg-[#f7f7f7] text-[#303030] hover:border-[#ff5870] hover:bg-[#fff1f2] dark:border-white/30 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#ff5870] dark:hover:bg-[#ff5870]/10";

  const otherButtonClass =
    surface === "light"
      ? "border-dashed border-[#ff5870] bg-white text-[#e0435a] hover:bg-[#fff1f2]"
      : "border-dashed border-[#ff5870] text-[#e0435a] hover:bg-[#ff5870]/5 dark:text-[#ff7a8d] dark:hover:bg-[#ff5870]/10";

  const countClass = surface === "light" ? "text-[#666]" : "text-[#666] dark:text-white/60";

  return (
    <div>
      <div className={invalid ? "rounded-md ring-1 ring-[#ff5870] ring-offset-2" : undefined}>
        <div role="group" aria-label="Interests" className="flex flex-wrap gap-2">
          {PROFILE_INTERESTS.map(({ name, icon }) => {
            const Icon = iconFor(icon);
            const selected = value.some((item) => item.toLowerCase() === name.toLowerCase());
            return (
              <button
                key={name}
                type="button"
                aria-pressed={selected}
                disabled={!selected && atLimit}
                onClick={() => toggle(name)}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5870] disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2.5 sm:text-sm ${
                  selected ? "border-[#ff5870] bg-[#ff5870] text-white" : unselectedClass
                }`}
              >
                <Icon size={15} className={selected ? "text-white" : "text-[#ff5870]"} />
                {name}
              </button>
            );
          })}
          {customInterests.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed="true"
              aria-label={`Remove ${name}`}
              onClick={() => toggle(name)}
              className="flex items-center gap-2 rounded-md border border-[#ff5870] bg-[#ff5870] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#e0435a] sm:px-4 sm:py-2.5 sm:text-sm"
            >
              <Sparkles size={15} aria-hidden />
              {name}
              <X size={13} aria-hidden />
            </button>
          ))}
          <button
            type="button"
            aria-expanded={otherOpen}
            disabled={atLimit}
            onClick={() => {
              setOtherOpen((open) => !open);
              setOtherError(undefined);
            }}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2.5 sm:text-sm ${otherButtonClass}`}
          >
            <Plus size={15} />
            Other
          </button>
        </div>
      </div>

      <p className={`mt-1.5 text-[10px] ${countClass}`}>
        {value.length}/{INTEREST_MAX} selected{atLimit ? " (maximum reached)" : ""}
      </p>

      {otherOpen && (
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={otherValue}
            onChange={(event) => {
              setOtherValue(event.target.value);
              setOtherError(undefined);
            }}
            onKeyDown={handleOtherKeyDown}
            maxLength={INTEREST_NAME_MAX}
            aria-label="Add another interest"
            aria-invalid={!!otherError}
            aria-describedby={otherError ? "other-interest-error" : undefined}
            placeholder="Type an interest"
            className="profile-input min-w-0 flex-1"
          />
          <button
            type="button"
            disabled={atLimit}
            onClick={addOther}
            className="h-10 shrink-0 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add interest
          </button>
        </div>
      )}
      {otherError && (
        <p id="other-interest-error" role="alert" className="mt-1 text-[10px] text-[#e0435a]">
          {otherError}
        </p>
      )}
    </div>
  );
}
