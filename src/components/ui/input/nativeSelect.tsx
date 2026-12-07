"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/utilities/helpers/cn";
import { compactFieldClasses, FieldShell } from "./fieldShell";

export type NativeSelectProps = Omit<ComponentProps<"select">, "children"> & {
  label: string;
  labelAdornment?: ReactNode;
  /** Shown inside the field on the left. */
  icon: ReactNode;
  options: readonly { value: string; label: string }[];
  /** Amber text under the field: the value was guessed. */
  warning?: string;
  /** Red text under the field; marks it invalid. */
  error?: string;
};

/** A styled native <select>: our border, icons and focus ring, the browser's own list. */
export function NativeSelect({
  label,
  labelAdornment,
  icon,
  options,
  warning,
  error,
  id,
  className,
  ...rest
}: NativeSelectProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const text = error ?? warning;
  const message = text ? ({ id: `${fieldId}-message`, text, tone: error ? "error" : "warning" } as const) : undefined;

  return (
    <FieldShell
      id={fieldId}
      label={label}
      labelAdornment={labelAdornment}
      icon={icon}
      endIcon={<ChevronDown aria-hidden />}
      message={message}
      className={className}
    >
      <select
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={message?.id}
        className={cn(compactFieldClasses, "cursor-pointer truncate")}
        {...rest}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}
