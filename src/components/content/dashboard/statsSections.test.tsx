import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockDashboard, stats, today } from "@/test/dashboardFixtures";
import { renderWithStore } from "@/test/renderWithStore";
import { NextSevenDays } from "./statsSections";

const day = { today, tz: "America/New_York" };
const dueToday = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    id: `t${index + 1}`,
    title: `Task ${index + 1}`,
    priority: "MEDIUM" as const,
    project: { id: "p1", name: "Website relaunch", colour: "vermilion" as const },
  }));
const withToday = (count: number) => ({
  ...stats,
  next7Days: stats.next7Days.map((entry, index) => (index === 0 ? { ...entry, count, tasks: dueToday(count) } : entry)),
});

async function openToday() {
  const card = await screen.findByRole("region", { name: "Next 7 days" });
  await userEvent.click(await within(card).findByRole("button", { name: /^Today, / }));
  return card;
}

beforeEach(() => vi.clearAllMocks());

describe("NextSevenDays: a day's list", () => {
  it("shows up to 5 tasks, then 'and N more'", async () => {
    mockDashboard({ stats: withToday(8) });
    renderWithStore(<NextSevenDays day={day} />);
    const card = await openToday();

    const list = within(card).getByRole("list", { name: /^Due on / });
    expect(
      within(list)
        .getAllByRole("listitem")
        .map((item) => item.textContent?.slice(0, 6))
    ).toEqual(["Task 1", "Task 2", "Task 3", "Task 4", "Task 5"]);
    expect(within(card).getByText("and 3 more")).toBeInTheDocument();
  });

  it("shows all 5 with no 'more' line when there are exactly 5", async () => {
    mockDashboard({ stats: withToday(5) });
    renderWithStore(<NextSevenDays day={day} />);
    const card = await openToday();

    expect(within(within(card).getByRole("list", { name: /^Due on / })).getAllByRole("listitem")).toHaveLength(5);
    expect(within(card).queryByText(/^and \d+ more$/)).not.toBeInTheDocument();
  });
});
