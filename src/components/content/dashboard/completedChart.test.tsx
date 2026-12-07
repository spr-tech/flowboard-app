import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockDashboard, stats, today } from "@/test/dashboardFixtures";
import { renderWithStore } from "@/test/renderWithStore";
import { CompletedChart } from "./completedChart";

const day = { today, tz: "America/New_York" };

/** 14 fixed days, 18 November to Tuesday 1 December 2026 (the chart only reads the dates it's given). */
const fourteenDays = (counts: number[]) =>
  counts.map((count, index) => ({ date: `2026-${index < 13 ? "11" : "12"}-${index < 13 ? 18 + index : "01"}`, count }));

function renderChart(counts: number[]) {
  mockDashboard({ stats: { ...stats, completedPerDay: fourteenDays(counts) } });
  return renderWithStore(<CompletedChart day={day} />);
}
const card = () => screen.findByRole("region", { name: "Completed, last 14 days" });
const columns = () => screen.getAllByTestId("completed-chart-day");
const lit = (column: Element) => column.querySelectorAll('circle[data-lit="true"]').length;
const pill = () => screen.getByTestId("completed-chart-pill");

beforeEach(() => vi.clearAllMocks());

describe("CompletedChart", () => {
  it("is the dashboard's one dark card, with the total and 'tasks'", async () => {
    renderChart([0, 1, 0, 3, 0, 0, 0, 2, 0, 8, 0, 0, 0, 1]);
    const region = await card();

    expect(region).toHaveClass("bg-surface-inverse", "text-fg-on-inverse");
    expect(await within(region).findByText("15")).toBeInTheDocument();
    expect(within(region).getByText("tasks")).toHaveClass("text-fg-muted-on-inverse");
    expect(region).toHaveTextContent("Last week · 4 tasks");
    expect(region).toHaveTextContent("This week · 11 tasks");
  });

  it("lights one dot per task in each day's column of 5, and writes the number above a busier day", async () => {
    renderChart([0, 1, 0, 3, 0, 0, 0, 2, 0, 8, 0, 0, 0, 1]);
    await within(await card()).findByText("15");

    expect(columns()).toHaveLength(14);
    for (const column of columns()) expect(column.querySelectorAll("circle")).toHaveLength(5);
    expect(columns().map(lit)).toEqual([0, 1, 0, 3, 0, 0, 0, 2, 0, 5, 0, 0, 0, 1]);
    expect(within(columns()[9] as HTMLElement).getByText("8")).toBeInTheDocument();
    expect(within(columns()[3] as HTMLElement).queryByText("3")).not.toBeInTheDocument();
    // The older week is dimmed; the newest is bright, ending on "Today".
    expect(columns()[0]).toHaveAttribute("opacity", "0.5");
    expect(columns()[7]).toHaveAttribute("opacity", "1");
    expect(columns()[13]).toHaveTextContent("Today");
  });

  it.each([
    [[1, 0, 0, 0, 0, 0, 0, 2, 1, 0, 0, 0, 0, 1], "↑ 3 more than last week"],
    [[2, 2, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0], "↓ 3 fewer than last week"],
    [[0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0], "Same as last week"],
  ])("compares this week with last week: %j → %s", async (counts, chip) => {
    renderChart(counts);
    const region = await card();

    expect(await within(region).findByText(chip.replace(/^[↑↓] /, ""))).toHaveTextContent(chip);
  });

  it("lists the 14 days and their counts for screen readers, and titles the chart", async () => {
    renderChart([0, 1, 0, 3, 0, 0, 0, 2, 0, 8, 0, 0, 0, 1]);
    const region = await card();

    const list = (await within(region).findAllByRole("list")).find((element) => element.classList.contains("sr-only"));
    const items = within(list as HTMLElement).getAllByRole("listitem");
    expect(items).toHaveLength(14);
    expect(items[0]).toHaveTextContent("Wednesday 18 November: 0 tasks completed");
    expect(items[9]).toHaveTextContent("Friday 27 November: 8 tasks completed");
    expect(items[13]).toHaveTextContent("Tuesday 1 December: 1 task completed");
    expect(within(region).getByRole("img", { name: "Tasks you completed each day, last 14 days" })).toBeInTheDocument();
  });

  it("shows the pointed-at day in a pill, and rests on today when the pointer leaves", async () => {
    renderChart([0, 1, 0, 3, 0, 0, 0, 2, 0, 8, 0, 0, 0, 1]);
    const region = await card();
    await within(region).findByText("15");

    expect(pill()).toHaveTextContent("Tue 1 Dec · 1 task");
    const chart = within(region).getByRole("img");
    await userEvent.hover(chart.querySelector('[data-day="2026-11-27"]') as Element);
    expect(pill()).toHaveTextContent("Fri 27 Nov · 8 tasks");
    await userEvent.hover(chart.querySelector('[data-day="2026-11-18"]') as Element);
    expect(pill()).toHaveTextContent("Wed 18 Nov · 0 tasks");

    await userEvent.unhover(chart);
    expect(pill()).toHaveTextContent("Tue 1 Dec · 1 task");
  });

  it("with nothing completed, says how to fill the chart instead of drawing 14 empty columns", async () => {
    renderChart(Array(14).fill(0));
    const region = await card();

    expect(
      await within(region).findByText("Tick a task when it's done, and your progress shows up here.")
    ).toBeInTheDocument();
    expect(region).toHaveTextContent(/0tasks/);
    expect(screen.queryAllByTestId("completed-chart-day")).toHaveLength(0);
    expect(within(region).queryByText(/last week/)).not.toBeInTheDocument();
  });
});
