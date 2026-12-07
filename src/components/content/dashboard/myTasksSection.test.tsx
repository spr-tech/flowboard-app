import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { MyTasksResponse } from "@/models/responses/dashboardResponses";
import { addDays, mockDashboard, task, today } from "@/test/dashboardFixtures";
import { renderWithStore } from "@/test/renderWithStore";
import type { DashboardFilter } from "@/utilities/helpers/dashboardFilter";
import { MyTasksSection } from "./myTasksSection";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

const day = { today, tz: "America/New_York" };
const many = (prefix: string, count: number, dueDate: string | null) =>
  Array.from({ length: count }, (_, index) => task(`${prefix}${index + 1}`, `${prefix} ${index + 1}`, dueDate));

/** 3 overdue, 2 today, 4 this week, 1 with no date: 10 open tasks, so 2 pages. */
const tenTasks: MyTasksResponse = {
  groups: [
    { key: "overdue", tasks: many("Late", 3, addDays(-1)) },
    { key: "today", tasks: many("Now", 2, today) },
    { key: "week", tasks: many("Soon", 4, addDays(2)) },
    { key: "none", tasks: many("Someday", 1, null) },
  ],
  completedThisWeek: [],
};

const renderSection = (filter: DashboardFilter = "all") =>
  renderWithStore(<MyTasksSection day={day} filter={filter} onClearFilter={vi.fn()} />);
const card = () => screen.getByRole("region", { name: "My tasks" });
const titles = () =>
  within(card())
    .getAllByRole("listitem")
    .map((row) => row.querySelector(".font-semibold")?.textContent);
const groupNames = () =>
  within(card())
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent);

beforeEach(() => vi.clearAllMocks());

describe("MyTasksSection: pages", () => {
  it("shows 6 tasks a page in group order, so the most urgent are on page 1", async () => {
    mockDashboard({ myTasks: tenTasks });
    renderSection();

    await within(await screen.findByRole("region", { name: "My tasks" })).findByText("Late 1");
    expect(titles()).toEqual(["Late 1", "Late 2", "Late 3", "Now 1", "Now 2", "Soon 1"]);
    // A group's pill counts the whole group, even when it runs onto the next page.
    expect(groupNames()).toEqual(["Overdue3", "Today2", "This week4"]);
    const pages = within(card()).getByRole("navigation", { name: "My tasks pages" });
    expect(pages).toHaveTextContent("Page 1 of 2");
    expect(within(pages).getByRole("button", { name: "Previous" })).toBeDisabled();

    await userEvent.click(within(pages).getByRole("button", { name: "Next" }));

    expect(titles()).toEqual(["Soon 2", "Soon 3", "Soon 4", "Someday 1"]);
    expect(groupNames()).toEqual(["This week4", "No due date1"]);
    expect(pages).toHaveTextContent("Page 2 of 2");
    expect(within(pages).getByRole("button", { name: "Next" })).toBeDisabled();
    await userEvent.click(within(pages).getByRole("button", { name: "Previous" }));
    expect(pages).toHaveTextContent("Page 1 of 2");
  });

  it("goes back to page 1 when the stat-card filter changes", async () => {
    mockDashboard({ myTasks: tenTasks });
    const view = renderSection("all");

    await within(await screen.findByRole("region", { name: "My tasks" })).findByText("Late 1");
    await userEvent.click(within(card()).getByRole("button", { name: "Next" }));
    expect(card()).toHaveTextContent("Page 2 of 2");

    view.rerender(<MyTasksSection day={day} filter="week" onClearFilter={vi.fn()} />);
    // Today and This week: 6 tasks, one page, starting from the top.
    expect(titles()).toEqual(["Now 1", "Now 2", "Soon 1", "Soon 2", "Soon 3", "Soon 4"]);
    expect(within(card()).queryByRole("navigation", { name: "My tasks pages" })).not.toBeInTheDocument();

    view.rerender(<MyTasksSection day={day} filter="all" onClearFilter={vi.fn()} />);
    expect(card()).toHaveTextContent("Page 1 of 2");
  });

  it("has no page buttons when everything fits on one page", async () => {
    mockDashboard({ myTasks: { groups: [{ key: "today", tasks: many("Now", 6, today) }], completedThisWeek: [] } });
    renderSection();

    await within(await screen.findByRole("region", { name: "My tasks" })).findByText("Now 6");
    expect(within(card()).queryByRole("navigation")).not.toBeInTheDocument();
  });
});

describe("MyTasksSection: count pill", () => {
  it("counts all my open tasks, across every page, beside the title", async () => {
    mockDashboard({ myTasks: tenTasks });
    renderSection();

    await within(await screen.findByRole("region", { name: "My tasks" })).findByText("Late 1");
    const pill = within(card()).getByText("open tasks").parentElement;
    expect(pill).toHaveTextContent("10 open tasks");
    // The same pill as the groups' counts, outside the heading so the card's name stays "My tasks".
    expect(pill).toHaveClass("rounded-full", "bg-surface-sunken", "text-xs");
    expect(screen.getByRole("heading", { level: 2, name: "My tasks" })).toBeInTheDocument();
  });

  it("still counts every open task when a filter shows only some", async () => {
    mockDashboard({ myTasks: tenTasks });
    renderSection("overdue");

    await within(await screen.findByRole("region", { name: "My tasks" })).findByText("Late 1");
    expect(titles()).toEqual(["Late 1", "Late 2", "Late 3"]);
    expect(within(card()).getByText("open tasks").parentElement).toHaveTextContent("10 open tasks");
  });

  it("says open task for exactly one", async () => {
    mockDashboard({ myTasks: { groups: [{ key: "today", tasks: many("Now", 1, today) }], completedThisWeek: [] } });
    renderSection();

    expect(
      (await within(await screen.findByRole("region", { name: "My tasks" })).findByText("open task")).parentElement
    ).toHaveTextContent("1 open task");
  });
});
