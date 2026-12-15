"use client";

import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  label: string;
  icon?: LucideIcon;
}

interface MultiSelectProps {
  options: MultiSelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  /** Turns the trigger red, e.g. when nothing is picked on submit. */
  invalid?: boolean;
  "aria-label"?: string;
}

/**
 * Dropdown with checkboxes; the picked options show as removable chips under it.
 * The panel opens in the page flow (not floating), so it can never spill out of its card,
 * and it closes with "Done", the trigger, Escape, or a click/focus outside.
 */
export default function MultiSelect({
  options,
  value,
  onChange,
  placeholder = "Select...",
  invalid,
  "aria-label": ariaLabel,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  // Close on a click outside.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.focus({ preventScroll: true });
  }, [open]);

  function toggle(label: string) {
    onChange(value.includes(label) ? value.filter((item) => item !== label) : [...value, label]);
  }

  function openList() {
    setActive(0);
    setOpen(true);
  }

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  // Close when keyboard focus leaves the whole component.
  function onBlur(event: FocusEvent<HTMLDivElement>) {
    if (open && !event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  }

  function onTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openList();
    }
  }

  function onListKeyDown(event: KeyboardEvent<HTMLUListElement>) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        setActive((index) => (index + 1) % options.length);
        break;
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        setActive((index) => (index - 1 + options.length) % options.length);
        break;
      case "Home":
        event.preventDefault();
        setActive(0);
        break;
      case "End":
        event.preventDefault();
        setActive(options.length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (options[active]) toggle(options[active].label);
        break;
      case "Escape":
        event.preventDefault();
        close();
        break;
    }
  }

  return (
    <div ref={rootRef} onBlur={onBlur}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onTriggerKeyDown}
        className="profile-input flex items-center justify-between gap-2 text-left"
        // Inline: .profile-input is unlayered CSS and would beat a Tailwind border class.
        style={invalid || open ? { borderColor: invalid ? "#ff5870" : "#ff6670" } : undefined}
      >
        <span className={cn("truncate", value.length === 0 && "text-[#999]")}>
          {value.length === 0 ? placeholder : `${value.length} selected`}
        </span>
        <ChevronDown size={16} className={cn("shrink-0 text-[#555] transition-transform", open && "rotate-180")} />
      </button>

      {/* Always rendered so it can animate; inert (unfocusable, hidden from screen readers) while closed. */}
      <div
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out motion-reduce:transition-none",
          open ? "mt-1.5 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="min-h-0 overflow-hidden">
        <div className="rounded-md border border-[#e3e3e3] bg-[#fcfcfc] p-2">
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-multiselectable="true"
            aria-label={ariaLabel}
            aria-activedescendant={`${listId}-${active}`}
            tabIndex={-1}
            onKeyDown={onListKeyDown}
            className="grid grid-cols-2 gap-1.5 outline-none sm:grid-cols-3"
          >
            {options.map((option, index) => {
              const selected = value.includes(option.label);
              const Icon = option.icon;
              return (
                <li
                  key={option.label}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={selected}
                  onPointerEnter={() => setActive(index)}
                  onClick={() => toggle(option.label)}
                  className={cn(
                    "flex cursor-pointer select-none items-center gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors",
                    selected
                      ? "border-[#ffc9cf] bg-[#fff1f2] text-[#e0435a]"
                      : "border-transparent bg-white text-[#303030] hover:border-[#e3e3e3]",
                    index === active && "ring-1 ring-[#ff9aa5]"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded border transition-colors",
                      selected ? "border-[#ff5870] bg-[#ff5870] text-white" : "border-[#c5c5c5] bg-white"
                    )}
                  >
                    {selected && <Check size={11} strokeWidth={3} />}
                  </span>
                  {Icon && <Icon size={14} className="shrink-0 opacity-70" />}
                  <span className="truncate">{option.label}</span>
                </li>
              );
            })}
          </ul>

          <div className="mt-2 flex items-center justify-between border-t border-[#ececec] pt-2">
            <button
              type="button"
              onClick={() => {
                onChange([]);
                // This button hides itself next render; keep focus inside so the panel stays open.
                listRef.current?.focus({ preventScroll: true });
              }}
              className={cn("px-1 text-[11px] text-[#777] hover:text-[#e0435a]", value.length === 0 && "invisible")}
            >
              Clear all
            </button>
            <button
              type="button"
              onClick={close}
              className="h-7 rounded-md bg-gradient-to-r from-[#ff5870] to-[#ff7651] px-4 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
            >
              Done
            </button>
          </div>
        </div>
        </div>
      </div>

      {/* Picked options as removable chips */}
      {value.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="Selected">
          {value.map((label) => {
            const Icon = options.find((option) => option.label === label)?.icon;
            return (
              <li
                key={label}
                className="animate-chip-in inline-flex h-7 items-center gap-1.5 rounded-full border border-[#ffc9cf] bg-[#fff1f2] pl-3 pr-1 text-[11px] text-[#e0435a]"
              >
                {Icon && <Icon size={12} />}
                {label}
                <button
                  type="button"
                  onClick={() => toggle(label)}
                  aria-label={`Remove ${label}`}
                  className="flex size-5 items-center justify-center rounded-full transition-colors hover:bg-[#ffd9de]"
                >
                  <X size={11} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
