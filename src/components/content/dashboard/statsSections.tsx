"use client";

import { useState } from "react";
import Link from "next/link";

import { Skeleton } from "@/components/ui/skeleton/skeleton";
import { StatusChip } from "@/components/ui/chip/statusChip";
import type { DueDayTask } from "@/models/responses/dashboardResponses";
import type { DashboardQuery } from "@/models/validations/dashboardValidation";
import { useDashboardStats } from "@/services/dashboardService";
import { PROJECT_COLOUR_STYLES } from "@/utilities/constants/projectColours";
import { cn } from "@/utilities/helpers/cn";
import { DashboardCard } from "./dashboardCard";

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const DOT_LIMIT = 4;
/** The chosen day's list shows this many tasks, then "and N more". */
export const DUE_DAY_LIST_LIMIT = 5;
const PRIORITY_CHIP = { HIGH: "high", MEDIUM: "medium", LOW: "low" } as const;

/** A YYYY-MM-DD day's weekday and date, read as a calendar day (no time zone shifts). */
export const dayParts = (day: string) => {
  const date = new Date(`${day}T00:00:00Z`);
  return {
    dow: date.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }),
    date: date.getUTCDate(),
    long: date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }),
    short: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }),
  };
};

export function useStatsCard(day: DashboardQuery) {
  const { data, isLoading, isError, refetch } = useDashboardStats(day);
  return { data, isLoading, isError: isError && !data, onRetry: () => void refetch() };
}

/**
 * Seven days from today, one dot per task of mine due that day; today is dark. Each day is a
 * button: it lists that day's tasks below the strip (from the same rows as the dots), and again
 * closes the list.
 */
export function NextSevenDays({ day }: { day: DashboardQuery }) {
  const { data, ...state } = useStatsCard(day);
  const [selected, setSelected] = useState<string | null>(null);
  const nothingDue = data ? data.next7Days.every(({ count }) => count === 0) : false;
  const chosen = data?.next7Days.find(({ date }) => date === selected) ?? null;
  return (
    <DashboardCard
      id="dashboard-next-7"
      title="Next 7 days"
      loadingLabel="Loading the next 7 days"
      {...state}
      skeleton={
        <div aria-hidden className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-20 rounded-2xl" />
          ))}
        </div>
      }
    >
      <ol className="grid grid-cols-7 gap-1.5">
        {data?.next7Days.map(({ date, count }, index) => {
          const parts = dayParts(date);
          const isToday = index === 0;
          const isSelected = date === selected;
          return (
            <li key={date} className="min-w-0">
              <button
                type="button"
                aria-pressed={isSelected}
                aria-label={`${isToday ? "Today, " : ""}${parts.long}: ${plural(count, "task")} due`}
                onClick={() => setSelected(isSelected ? null : date)}
                className={cn(
                  "flex w-full cursor-pointer flex-col items-center gap-1 rounded-2xl py-2.5 outline-none focus-visible:ring-4 focus-visible:ring-focus",
                  isToday ? "bg-surface-inverse text-fg-on-inverse" : "bg-surface-page hover:bg-surface-sunken",
                  isSelected && "ring-2 ring-fg-primary ring-offset-2 ring-offset-surface-card"
                )}
              >
                <span className="text-[11px] font-semibold opacity-80">{parts.dow}</span>
                <span className="font-heading text-lg font-bold">{parts.date}</span>
                <span aria-hidden className="flex h-2 items-center gap-0.5">
                  {Array.from({ length: Math.min(count, DOT_LIMIT) }, (_, dot) => (
                    <span key={dot} className={cn("size-1.5 rounded-full", isToday ? "bg-highlight" : "bg-primary")} />
                  ))}
                  {count > DOT_LIMIT && <span className="text-[10px] leading-none font-bold">+</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {chosen ? (
        <DueDayList date={chosen.date} tasks={chosen.tasks} />
      ) : (
        nothingDue && <p className="text-sm text-fg-secondary">Nothing due this week.</p>
      )}
    </DashboardCard>
  );
}

/**
 * The chosen day's tasks: title, project and priority; each opens the task on its board. Up to 5
 * (already by priority, so the most important), then "and N more".
 */
function DueDayList({ date, tasks }: { date: string; tasks: DueDayTask[] }) {
  const parts = dayParts(date);
  if (tasks.length === 0) {
    return (
      <p role="status" className="text-sm text-fg-secondary">
        Nothing due on {parts.dow} {parts.date}
      </p>
    );
  }
  const hidden = tasks.length - DUE_DAY_LIST_LIMIT;
  return (
    <div className="flex flex-col gap-1">
      <ul aria-label={`Due on ${parts.long}`} className="flex flex-col divide-y divide-line-subtle">
        {tasks.slice(0, DUE_DAY_LIST_LIMIT).map((task) => (
          <li key={task.id} className="min-w-0">
            <Link
              href={`/projects/${task.project.id}?task=${task.id}`}
              className="flex items-center gap-3 py-2.5 hover:text-fg-link-hover"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold wrap-anywhere">{task.title}</span>
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-fg-secondary">
                  <span
                    aria-hidden
                    className={cn("size-2 shrink-0 rounded-full", PROJECT_COLOUR_STYLES[task.project.colour].fill)}
                  />
                  <span className="truncate">{task.project.name}</span>
                </span>
              </span>
              <StatusChip status={PRIORITY_CHIP[task.priority]} />
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="text-sm font-semibold text-fg-secondary">and {hidden} more</p>}
    </div>
  );
}

const PRIORITIES = [
  { key: "HIGH", label: "High", className: "bg-primary" },
  { key: "MEDIUM", label: "Medium", className: "bg-project-amber" },
  { key: "LOW", label: "Low", className: "bg-project-blue" },
] as const;

/**
 * My open tasks split by priority: one bar (2px gaps between parts) and a legend with each
 * count, so the colours are never the only way to tell the parts apart.
 */
export function OpenWorkByPriority({ day }: { day: DashboardQuery }) {
  const { data, ...state } = useStatsCard(day);
  const counts = data?.openByPriority;
  const total = counts ? counts.HIGH + counts.MEDIUM + counts.LOW : 0;
  return (
    <DashboardCard
      id="dashboard-priority"
      title="Open work by priority"
      loadingLabel="Loading open work by priority"
      {...state}
      skeleton={
        <div aria-hidden className="flex flex-col gap-3">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 rounded-full" />
        </div>
      }
    >
      <p className="text-sm text-fg-secondary">
        {total > 0 ? `${plural(total, "open task")} assigned to you` : "No open work."}
      </p>
      {total > 0 && counts && (
        <>
          <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            {PRIORITIES.filter(({ key }) => counts[key] > 0).map(({ key, className }) => (
              <span key={key} className={cn("h-full", className)} style={{ flexGrow: counts[key] }} />
            ))}
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-secondary">
            {PRIORITIES.map(({ key, label, className }) => (
              <li key={key} className="flex items-center gap-1.5">
                <span aria-hidden className={cn("size-2.5 rounded-full", className)} />
                {label} · <strong className="text-fg-primary">{counts[key]}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </DashboardCard>
  );
}
