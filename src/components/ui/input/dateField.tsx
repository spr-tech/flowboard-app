"use client";

import { useId, type ComponentProps } from "react";
import { CalendarDays } from "lucide-react";

import { cn } from "@/utilities/helpers/cn";
import { compactFieldClasses, FieldShell } from "./fieldShell";

export type DateFieldProps = Omit<ComponentProps<"input">, "type"> & {
  label: string;
  /** Muted text under the field, such as the date written out. */
  hint?: string;
  warning?: string;
  error?: string;
};

/**
 * A styled native date input (YYYY-MM-DD value). Our calendar icon sits on the left; the browser's
 * picker button is stretched invisibly over the whole field, so a click anywhere opens the picker.
 */
export function DateField({ label, hint, warning, error, id, className, ...rest }: DateFieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const text = error ?? warning ?? hint;
  const tone = error ? "error" : warning ? "warning" : "muted";
  const message = text ? ({ id: `${fieldId}-message`, text, tone } as const) : undefined;

  return (
    <FieldShell id={fieldId} label={label} icon={<CalendarDays aria-hidden />} message={message} className={className}>
      <input
        id={fieldId}
        type="date"
        aria-invalid={error ? true : undefined}
        aria-describedby={message?.id}
        className={cn(
          compactFieldClasses,
          "relative pr-3",
          "[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-auto [&::-webkit-calendar-picker-indicator]:w-auto [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0"
        )}
        {...rest}
      />
    </FieldShell>
  );
}
