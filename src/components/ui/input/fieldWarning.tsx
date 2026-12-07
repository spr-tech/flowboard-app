"use client";

import { TriangleAlert } from "lucide-react";

import { cn } from "@/utilities/helpers/cn";
import { useMediaQuery } from "@/utilities/hooks/useMediaQuery";

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

type FieldWarningProps = {
  id?: string;
  text: string;
  /** Text size and spacing; the tone is always the warning tone. */
  className?: string;
};

/**
 * A warning under a field that doesn't block the form (amber, not the red of an error), such as
 * "You already have a project called …". Announced politely. When it appears, the icon and text
 * grow a little and back, twice, then stay still: mount it only while the warning applies, so the
 * animation plays again only when the warning goes away and comes back. No motion for people who
 * ask for reduced motion.
 */
export function FieldWarning({ id, text, className }: FieldWarningProps) {
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  return (
    <p id={id} role="status" className={cn("text-sm text-warning", className)}>
      <span className={cn("inline-flex origin-left items-start gap-1.5", !reducedMotion && "animate-attention")}>
        <span className="flex h-[1lh] shrink-0 items-center">
          <TriangleAlert aria-hidden className="size-[1em]" />
        </span>
        <span>{text}</span>
      </span>
    </p>
  );
}
