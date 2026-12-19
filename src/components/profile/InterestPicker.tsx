"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { iconFor } from "@/lib/icon-for";
import { interestNameError, INTEREST_MAX, INTEREST_NAME_MAX, PROFILE_INTERESTS } from "@/lib/profile-interests";

interface InterestPickerProps {
  value: string[];
  onChange: (interests: string[]) => void;
  invalid?: boolean;
}

export default function InterestPicker({ value, onChange, invalid }: InterestPickerProps) {
  const [otherOpen, setOtherOpen] = useState(false);
  const [otherValue, setOtherValue] = useState("");
  const [otherError, setOtherError] = useState<string>();
  const known = new Set(PROFILE_INTERESTS.map(({ name }) => name.toLowerCase()));
  const customInterests = value.filter((name) => !known.has(name.toLowerCase()));

  function toggle(name: string) {
    const existing = value.find((item) => item.toLowerCase() === name.toLowerCase());
    if (existing) {
      onChange(value.filter((item) => item.toLowerCase() !== name.toLowerCase()));
    } else if (value.length < INTEREST_MAX) {
      onChange([...value, name]);
    }
  }

  function addOther(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    onChange([...value, name]);
    setOtherValue("");
    setOtherError(undefined);
  }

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
                disabled={!selected && value.length >= INTEREST_MAX}
                onClick={() => toggle(name)}
                className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff5870] disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2.5 sm:text-sm ${
                  selected
                    ? "border-[#ff5870] bg-[#ff5870] text-white"
                    : "border-[#d2d2d2] bg-[#f7f7f7] text-[#303030] hover:border-[#ff5870] hover:bg-[#fff1f2] dark:border-white/30 dark:bg-white/[0.06] dark:text-white dark:hover:border-[#ff5870] dark:hover:bg-[#ff5870]/10"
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
              onClick={() => toggle(name)}
              className="flex items-center gap-2 rounded-md border border-[#ff5870] bg-[#ff5870] px-3 py-2 text-xs text-white transition-colors sm:px-4 sm:py-2.5 sm:text-sm"
            >
              {name}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={otherOpen}
            disabled={value.length >= INTEREST_MAX}
            onClick={() => {
              setOtherOpen((open) => !open);
              setOtherError(undefined);
            }}
            className="flex items-center gap-1.5 rounded-md border border-dashed border-[#ff5870] px-3 py-2 text-xs font-medium text-[#e0435a] transition-colors hover:bg-[#ff5870]/5 disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2.5 sm:text-sm"
          >
            <Plus size={15} />
            Other
          </button>
        </div>
      </div>

      {otherOpen && (
        <form onSubmit={addOther} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            value={otherValue}
            onChange={(event) => {
              setOtherValue(event.target.value);
              setOtherError(undefined);
            }}
            maxLength={INTEREST_NAME_MAX}
            aria-label="Add another interest"
            aria-invalid={!!otherError}
            aria-describedby={otherError ? "other-interest-error" : undefined}
            placeholder="Type an interest"
            className="profile-input min-w-0 flex-1"
          />
          <button
            type="submit"
            disabled={value.length >= INTEREST_MAX}
            className="h-9 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            Add interest
          </button>
        </form>
      )}
      {otherError && (
        <p id="other-interest-error" role="alert" className="mt-1 text-[10px] text-[#e0435a]">
          {otherError}
        </p>
      )}
    </div>
  );
}
