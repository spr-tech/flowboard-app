// The numbers and shapes behind the dark "Completed, last 14 days" chart (completedChart.tsx).
// Pure, so they're tested without drawing anything. Units are the SVG's viewBox units.
import type { DayCount } from "@/models/responses/dashboardResponses";

/** Dots per day's column; a busier day lights all of them and writes its number above. */
export const DOTS_PER_DAY = 5;
export const COLUMN_WIDTH = 24;
export const CHART_WIDTH = COLUMN_WIDTH * 14;
export const DOT_RADIUS = 4.5;
const DOT_GAP = 15;
/** The centre of the lowest dot. */
export const DOT_BASE_Y = 100;
/** The floor: the bottom of the lowest dot, where the curve runs on an empty day. */
export const FLOOR_Y = DOT_BASE_Y + DOT_RADIUS;
export const DAY_LABEL_Y = DOT_BASE_Y + 22;
export const CHART_HEIGHT = 130;

/** The centre of day `index`'s column. */
export const columnX = (index: number) => index * COLUMN_WIDTH + COLUMN_WIDTH / 2;

/** The centre of dot `level` (0 is the lowest). */
export const dotY = (level: number) => DOT_BASE_Y - level * DOT_GAP;

/** How many of a day's dots are lit. */
export const litDots = (count: number) => Math.min(count, DOTS_PER_DAY);

/** Where the curve crosses a day: the top of its highest lit dot, or the floor on an empty day. */
export const curveY = (count: number) => (count > 0 ? dotY(litDots(count) - 1) - DOT_RADIUS : FLOOR_Y);

/** The 14 days split into last week (the older 7) and this week (the newest 7, today included). */
export function weekTotals(days: readonly DayCount[]) {
  const sum = (part: readonly DayCount[]) => part.reduce((total, { count }) => total + count, 0);
  return { lastWeek: sum(days.slice(0, 7)), thisWeek: sum(days.slice(7)) };
}

/** The chip under the total: "↑ 2 more than last week", "↓ 1 fewer than last week", "Same as last week". */
export function weekChange(thisWeek: number, lastWeek: number): { arrow: "↑" | "↓" | null; text: string } {
  const difference = thisWeek - lastWeek;
  if (difference > 0) return { arrow: "↑", text: `${difference} more than last week` };
  if (difference < 0) return { arrow: "↓", text: `${-difference} fewer than last week` };
  return { arrow: null, text: "Same as last week" };
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * A smooth line through each day's curve point. Each step is a cubic Bézier whose handles sit
 * halfway between the two days at each end's own height, so the line is flat at every point and
 * never swings above a peak or below the floor.
 */
export function curvePath(counts: readonly number[]): string {
  return counts
    .map((count, index) => {
      const x = columnX(index);
      const y = round(curveY(count));
      if (index === 0) return `M ${x} ${y}`;
      const previousY = round(curveY(counts[index - 1]));
      const middle = x - COLUMN_WIDTH / 2;
      return `C ${middle} ${previousY} ${middle} ${y} ${x} ${y}`;
    })
    .join(" ");
}

/** The curve closed down to the floor: the area the lime hairlines are clipped to. */
export function areaPath(counts: readonly number[]): string {
  if (counts.length === 0) return "";
  return `${curvePath(counts)} L ${columnX(counts.length - 1)} ${FLOOR_Y} L ${columnX(0)} ${FLOOR_Y} Z`;
}
