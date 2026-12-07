"use client";

import { useId, useState, type PointerEvent } from "react";

import { Skeleton } from "@/components/ui/skeleton/skeleton";
import type { DayCount } from "@/models/responses/dashboardResponses";
import type { DashboardQuery } from "@/models/validations/dashboardValidation";
import { cn } from "@/utilities/helpers/cn";
import {
  areaPath,
  CHART_HEIGHT,
  CHART_WIDTH,
  COLUMN_WIDTH,
  columnX,
  curvePath,
  curveY,
  DAY_LABEL_Y,
  DOT_RADIUS,
  DOTS_PER_DAY,
  dotY,
  FLOOR_Y,
  litDots,
  weekChange,
  weekTotals,
} from "./completedChartData";
import { DashboardCard } from "./dashboardCard";
import { dayParts, plural, useStatsCard } from "./statsSections";

const taskWord = (count: number) => (count === 1 ? "task" : "tasks");

/**
 * My completed tasks for the last 14 days, on the dashboard's one dark card (on purpose): the
 * total, a chip comparing this week with last week, and the dot chart. The numbers are also in an
 * sr-only list, so nothing here depends on seeing the chart.
 */
export function CompletedChart({ day }: { day: DashboardQuery }) {
  const { data, ...state } = useStatsCard(day);
  const days = data?.completedPerDay ?? [];
  const { lastWeek, thisWeek } = weekTotals(days);
  const total = lastWeek + thisWeek;
  const change = weekChange(thisWeek, lastWeek);

  return (
    <DashboardCard
      id="dashboard-completed"
      title="Completed, last 14 days"
      tone="dark"
      loadingLabel="Loading completed tasks"
      {...state}
      skeleton={<Skeleton className="h-48 rounded-2xl opacity-20" />}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="flex items-baseline gap-1.5">
          <strong className="font-heading text-4xl font-extrabold tracking-tight">{total}</strong>
          <span className="text-sm font-semibold text-fg-muted-on-inverse">{taskWord(total)}</span>
        </p>
        {total > 0 && (
          <p
            className={cn(
              "rounded-full bg-surface-inverse-raised px-2.5 py-1 text-xs font-semibold",
              change.arrow === "↑" ? "text-highlight" : "text-fg-on-inverse"
            )}
          >
            {change.arrow && <span aria-hidden>{change.arrow} </span>}
            {change.text}
          </p>
        )}
      </div>
      {total === 0 ? (
        // Fourteen empty columns say nothing; the same space says how to fill them.
        <p className="flex min-h-40 items-center justify-center rounded-2xl bg-surface-inverse-raised px-6 text-center text-sm text-fg-muted-on-inverse">
          Tick a task when it&apos;s done, and your progress shows up here.
        </p>
      ) : (
        <DotChart days={days} lastWeek={lastWeek} thisWeek={thisWeek} />
      )}
    </DashboardCard>
  );
}

type DotChartProps = { days: DayCount[]; lastWeek: number; thisWeek: number };

/**
 * Each day is a column of 5 dots, one lit per task (a busier day lights all 5 and writes its
 * number above). The older week sits dimmed on a darker panel. A lime curve joins the tops of the
 * lit dots, with hairlines under it. Pointing at (or tapping) a day shows a line, a dot on the
 * curve and "Tue 1 Dec · 1 task"; with no pointer it rests on today.
 */
function DotChart({ days, lastWeek, thisWeek }: DotChartProps) {
  const id = useId();
  const [pointed, setPointed] = useState<number | null>(null);
  const counts = days.map(({ count }) => count);
  const active = pointed ?? days.length - 1;
  const activeDay = days[active];
  const activeParts = activeDay ? dayParts(activeDay.date) : null;

  // A touch captures the pointer to the column it started on; let go, so sliding a finger along
  // the chart moves the marker from day to day.
  const releaseTouch = (event: PointerEvent<SVGSVGElement>) => {
    const target = event.target as Element;
    if (target.hasPointerCapture?.(event.pointerId)) target.releasePointerCapture(event.pointerId);
  };

  // Keep the pill inside the card at both ends.
  const pillPosition =
    active < 2
      ? { left: `${((active * COLUMN_WIDTH) / CHART_WIDTH) * 100}%` }
      : active > days.length - 3
        ? { left: `${(((active + 1) * COLUMN_WIDTH) / CHART_WIDTH) * 100}%`, transform: "translateX(-100%)" }
        : { left: `${(columnX(active) / CHART_WIDTH) * 100}%`, transform: "translateX(-50%)" };

  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden className="grid grid-cols-2 text-xs font-semibold">
        <span className="text-fg-muted-on-inverse opacity-70">Last week · {plural(lastWeek, "task")}</span>
        <span className="pl-2 text-fg-on-inverse">This week · {plural(thisWeek, "task")}</span>
      </div>
      <div className="relative pt-8">
        {activeDay && activeParts && (
          <span
            aria-hidden
            data-testid="completed-chart-pill"
            className="absolute top-0 rounded-full bg-highlight px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-fg-on-highlight"
            style={pillPosition}
          >
            {activeParts.dow} {activeParts.short} · {plural(activeDay.count, "task")}
          </span>
        )}
        <svg
          role="img"
          aria-labelledby={`${id}-title`}
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          className="block h-auto w-full touch-pan-y select-none"
          onPointerDown={releaseTouch}
          onPointerLeave={() => setPointed(null)}
        >
          <title id={`${id}-title`}>Tasks you completed each day, last 14 days</title>
          <defs>
            <clipPath id={`${id}-area`}>
              <path d={areaPath(counts)} />
            </clipPath>
          </defs>
          <rect
            x={0}
            y={0}
            width={COLUMN_WIDTH * 7}
            height={CHART_HEIGHT}
            rx={12}
            className="fill-surface-inverse-sunken"
          />
          <g clipPath={`url(#${id}-area)`} className="stroke-highlight" strokeOpacity={0.35} strokeWidth={0.75}>
            {Array.from({ length: CHART_WIDTH / 4 }, (_, index) => (
              <line key={index} x1={index * 4 + 2} x2={index * 4 + 2} y1={0} y2={FLOOR_Y} />
            ))}
          </g>
          <line
            x1={columnX(active)}
            x2={columnX(active)}
            y1={0}
            y2={FLOOR_Y}
            className="stroke-fg-on-inverse"
            strokeOpacity={0.5}
            strokeWidth={1}
          />
          {days.map(({ date, count }, index) => (
            <DayColumn key={date} date={date} count={count} index={index} isToday={index === days.length - 1} />
          ))}
          <path d={curvePath(counts)} fill="none" className="stroke-highlight" strokeWidth={2} />
          <circle
            cx={columnX(active)}
            cy={curveY(activeDay?.count ?? 0)}
            r={4.5}
            className="fill-highlight stroke-surface-inverse"
            strokeWidth={2}
          />
          {/* Last, so they're on top: each day's hit area for the pointer. */}
          {days.map(({ date }, index) => (
            <rect
              key={date}
              data-day={date}
              x={index * COLUMN_WIDTH}
              y={0}
              width={COLUMN_WIDTH}
              height={CHART_HEIGHT}
              fill="transparent"
              onPointerEnter={() => setPointed(index)}
            />
          ))}
        </svg>
      </div>
      <ol className="sr-only">
        {days.map(({ date, count }) => (
          <li key={date}>
            {dayParts(date).long}: {plural(count, "task")} completed
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One day's 5 dots (lit ones lime), its number above when it has more than 5, and its letter. */
function DayColumn({ date, count, index, isToday }: { date: string; count: number; index: number; isToday: boolean }) {
  const x = columnX(index);
  const lit = litDots(count);
  const isOlderWeek = index < 7;
  return (
    <g data-testid="completed-chart-day" data-count={count} opacity={isOlderWeek ? 0.5 : 1}>
      {Array.from({ length: DOTS_PER_DAY }, (_, level) => (
        <circle
          key={level}
          data-lit={level < lit}
          cx={x}
          cy={dotY(level)}
          r={DOT_RADIUS}
          className={level < lit ? "fill-highlight" : "fill-fg-on-inverse/15"}
        />
      ))}
      {count > DOTS_PER_DAY && (
        <text
          x={x}
          y={dotY(DOTS_PER_DAY - 1) - DOT_RADIUS - 6}
          textAnchor="middle"
          className="fill-fg-on-inverse text-[10px] font-bold"
        >
          {count}
        </text>
      )}
      {/* "Today" is wider than a column: it ends at the chart's right edge instead of centring. */}
      <text
        x={isToday ? CHART_WIDTH - 1 : x}
        y={DAY_LABEL_Y}
        textAnchor={isToday ? "end" : "middle"}
        className={cn("text-[10px] font-semibold", isToday ? "fill-fg-on-inverse" : "fill-fg-muted-on-inverse")}
      >
        {isToday ? "Today" : dayParts(date).dow.charAt(0)}
      </text>
    </g>
  );
}
