"use client";

import { useId, useState } from "react";
import { Clock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatTimeUS } from "@/utils/formatDateUS";

/** A stored time: 24-hour "HH:mm". */
export const TIME_24H = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Read a typed time and return "HH:mm", or null if it isn't a time.
 * Accepts "2:30 PM", "2:30pm", "2pm", "2 p", "230p", "14:30", "1430",
 * "noon" and "midnight". With no AM/PM, 1–6 means PM and 7–11 means AM,
 * because open houses run in the daytime; the box then shows which it
 * picked, so the seller can see and change it.
 */
export function parseTimeInput(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/\./g, "");
  if (!t) return null;
  if (t === "noon") return "12:00";
  if (t === "midnight") return "00:00";

  const match = t.match(/^(\d{1,2})(?::?(\d{2}))?\s*(a|am|p|pm)?$/);
  if (!match) return null;

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const period = match[3]?.[0];
  if (minute > 59) return null;

  if (period) {
    if (hour < 1 || hour > 12) return null;
    if (period === "a") hour = hour === 12 ? 0 : hour;
    else hour = hour === 12 ? 12 : hour + 12;
  } else if (hour > 23) {
    return null;
  } else if (hour >= 1 && hour <= 6) {
    hour += 12;
  }

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

// Choices for the dropdown: every 15 minutes from 6:00 AM to 10:00 PM.
const TIME_OPTIONS = Array.from({ length: (22 - 6) * 4 + 1 }, (_, i) => {
  const minutes = 6 * 60 + i * 15;
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return formatTimeUS(`${hh}:${mm}`);
});

interface TimeFieldProps {
  /** "HH:mm" when valid. While the typed text isn't a time yet, it holds that text, so the form can show an error. */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  name?: string;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean;
}

export function TimeField({
  value,
  onChange,
  onBlur,
  name,
  placeholder = "e.g. 2:00 PM",
  className,
  ...rest
}: TimeFieldProps) {
  const listId = useId();
  const display = (v: string) => (TIME_24H.test(v) ? formatTimeUS(v) : v);
  const [text, setText] = useState(() => display(value ?? ""));
  const [syncedValue, setSyncedValue] = useState(value);

  // The form changed the value (e.g. reset): show the new value.
  if (value !== syncedValue) {
    setSyncedValue(value);
    setText(display(value ?? ""));
  }

  const commit = (raw: string) => {
    const parsed = parseTimeInput(raw);
    const next = parsed ?? raw.trim();
    setSyncedValue(next);
    setText(parsed ? formatTimeUS(parsed) : raw);
    onChange(next);
  };

  return (
    <div className="relative">
      <Clock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary-gray" />
      <Input
        type="text"
        name={name}
        inputMode="text"
        autoComplete="off"
        list={listId}
        placeholder={placeholder}
        value={text}
        aria-invalid={rest["aria-invalid"]}
        onChange={(e) => {
          const raw = e.target.value;
          // Picking from the dropdown fills in a whole option: save it now.
          if (TIME_OPTIONS.includes(raw)) commit(raw);
          else setText(raw);
        }}
        onBlur={() => {
          commit(text);
          onBlur?.();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(text);
          }
        }}
        className={cn("pl-9", className)}
      />
      <datalist id={listId}>
        {TIME_OPTIONS.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
    </div>
  );
}
