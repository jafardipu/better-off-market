"use client";

import { Minus, Plus } from "lucide-react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { Controller } from "react-hook-form";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const MAX_AGE = 200;

// Age of a major component, in whole years. The counter runs
// blank → "New" (stored as 0) → 1 → 2 → …; there is no "0" step.
// Blank means the seller didn't give an age, and the listing shows nothing.
type Age = number | undefined;

const display = (age: Age) =>
  age === undefined ? "" : age === 0 ? "New" : String(age);

const step = (age: Age, by: 1 | -1): Age => {
  if (by === 1) return age === undefined ? 0 : Math.min(age + 1, MAX_AGE);
  if (age === undefined || age === 0) return undefined; // New → blank
  return age - 1; // 1 → New
};

// Typing: digits set the age ("0" means New); clearing the box (or
// backspacing "New") makes it blank. Typing over "New" keeps only the digits.
const parse = (text: string): Age => {
  const digits = text.replace(/\D/g, "").slice(0, 3);
  if (!digits) return undefined;
  return Math.min(Number(digits), MAX_AGE);
};

const toAge = (value: unknown): Age =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;

interface AgeStepperFieldProps<T extends FieldValues> {
  name: FieldPath<T>;
  control: Control<T>;
  label?: string;
  error?: string;
}

export function AgeStepperField<T extends FieldValues>({
  name,
  control,
  label = "Age",
  error,
}: AgeStepperFieldProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => {
        const age = toAge(field.value);
        const set = (next: Age) => field.onChange(next);
        const buttonClass =
          "flex w-10 shrink-0 items-center justify-center text-primary-gray transition-colors hover:bg-[#E6E8EA] hover:text-primary-black disabled:pointer-events-none disabled:opacity-40";
        return (
          <div className="w-full">
            <Label className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-primary-black">
              {label}
            </Label>
            <div
              className={cn(
                "flex h-10.5 overflow-hidden rounded-md border bg-[#F2F4F6]",
                error ? "border-red-400" : "border-[#E2E8F0]",
              )}
            >
              <button
                type="button"
                aria-label={`Decrease ${label.toLowerCase()}`}
                onClick={() => set(step(age, -1))}
                disabled={age === undefined}
                className={buttonClass}
              >
                <Minus className="size-4" />
              </button>
              <input
                ref={field.ref}
                name={field.name}
                onBlur={field.onBlur}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Years Old"
                value={display(age)}
                onChange={(e) => set(parse(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    set(step(age, 1));
                  } else if (e.key === "ArrowDown") {
                    e.preventDefault();
                    set(step(age, -1));
                  }
                }}
                className="w-full min-w-0 bg-transparent text-center text-sm text-primary-black outline-none placeholder:text-muted-foreground"
              />
              <button
                type="button"
                aria-label={`Increase ${label.toLowerCase()}`}
                onClick={() => set(step(age, 1))}
                disabled={age === MAX_AGE}
                className={buttonClass}
              >
                <Plus className="size-4" />
              </button>
            </div>
            {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
          </div>
        );
      }}
    />
  );
}
