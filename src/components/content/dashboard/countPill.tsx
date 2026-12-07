import { cn } from "@/utilities/helpers/cn";

type CountPillProps = {
  count: number;
  /** Read after the number by screen readers ("open tasks"), so "3" isn't heard on its own. */
  srLabel?: string;
  className?: string;
};

/** The small count beside a title: the "Overdue 1" pill in My tasks, and the card titles. */
export function CountPill({ count, srLabel, className }: CountPillProps) {
  return (
    <span className={cn("rounded-full bg-surface-sunken px-2 text-xs font-semibold text-fg-secondary", className)}>
      {count}
      {srLabel && <span className="sr-only"> {srLabel}</span>}
    </span>
  );
}
