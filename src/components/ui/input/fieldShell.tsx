"use client";

import type { ReactNode } from "react";

import { Label } from "@/components/ui/primitives/label";
import { cn } from "@/utilities/helpers/cn";

/**
 * The look shared by NativeSelect and DateField: sand border (1.5px, 12px radius) that darkens
 * on hover, a dark border and a sand ring on focus. appearance-none so our icons replace the
 * browser's; the list or calendar that opens stays the browser's own (native on phones).
 */
export const compactFieldClasses = cn(
  "h-11 w-full min-w-0 appearance-none rounded-field border-[1.5px] border-line-strong bg-surface-card pr-9 pl-10 text-sm text-fg-primary transition-colors",
  "hover:border-fg-muted focus-visible:border-line-focus focus-visible:ring-4 focus-visible:ring-line-subtle focus-visible:outline-none",
  "disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-fg-secondary aria-invalid:border-danger"
);

type FieldShellProps = {
  id: string;
  label: string;
  /** Beside the label, such as a colour dot. */
  labelAdornment?: ReactNode;
  /** Inside the field on the left. */
  icon: ReactNode;
  /** Inside the field on the right (a chevron for selects). */
  endIcon?: ReactNode;
  message?: { id: string; text: string; tone: "muted" | "warning" | "error" };
  className?: string;
  children: ReactNode;
};

const toneClasses = { muted: "text-fg-muted", warning: "text-warning", error: "text-danger" } as const;

/** Label, the field with its icons, and an optional message under it. */
export function FieldShell({
  id,
  label,
  labelAdornment,
  icon,
  endIcon,
  message,
  className,
  children,
}: FieldShellProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id} className="flex items-center gap-1.5 text-sm font-semibold text-fg-primary">
        {labelAdornment}
        {label}
      </Label>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-muted [&_svg]:size-4">
          {icon}
        </span>
        {children}
        {endIcon && (
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-fg-muted [&_svg]:size-4">
            {endIcon}
          </span>
        )}
      </div>
      {message && (
        <p id={message.id} className={cn("text-xs", toneClasses[message.tone])}>
          {message.text}
        </p>
      )}
    </div>
  );
}
