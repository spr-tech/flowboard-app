import { describe, expect, it } from "vitest";

import {
  areaPath,
  curvePath,
  curveY,
  dotY,
  DOT_RADIUS,
  FLOOR_Y,
  litDots,
  weekChange,
  weekTotals,
} from "./completedChartData";

const days = (counts: number[]) =>
  counts.map((count, index) => ({ date: `2026-12-${String(index + 1).padStart(2, "0")}`, count }));

describe("completed chart numbers", () => {
  it("splits the 14 days into last week (older 7) and this week (newest 7)", () => {
    expect(weekTotals(days([1, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 0, 1, 2]))).toEqual({ lastWeek: 3, thisWeek: 6 });
  });

  it.each([
    [5, 2, { arrow: "↑", text: "3 more than last week" }],
    [1, 4, { arrow: "↓", text: "3 fewer than last week" }],
    [2, 2, { arrow: null, text: "Same as last week" }],
  ] as const)("this week %i against last week %i", (thisWeek, lastWeek, expected) => {
    expect(weekChange(thisWeek, lastWeek)).toEqual(expected);
  });

  it("lights one dot per task, never more than 5", () => {
    expect([0, 1, 5, 9].map(litDots)).toEqual([0, 1, 5, 5]);
  });

  it("puts the curve on the top of the highest lit dot, or on the floor for an empty day", () => {
    expect(curveY(0)).toBe(FLOOR_Y);
    expect(curveY(1)).toBe(dotY(0) - DOT_RADIUS);
    expect(curveY(3)).toBe(dotY(2) - DOT_RADIUS);
    expect(curveY(12)).toBe(curveY(5));
  });

  it("draws one smooth step per day after the first, and closes the area along the floor", () => {
    const path = curvePath([0, 2, 1]);

    expect(path.startsWith(`M 12 ${FLOOR_Y}`)).toBe(true);
    expect(path.match(/C /g)).toHaveLength(2);
    expect(areaPath([0, 2, 1]).endsWith(`L 60 ${FLOOR_Y} L 12 ${FLOOR_Y} Z`)).toBe(true);
    expect(areaPath([])).toBe("");
  });
});
