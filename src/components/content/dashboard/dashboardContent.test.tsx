import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { emptyStats, mockDashboard, noTasks, summary, today } from "@/test/dashboardFixtures";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import type { DashboardFilter } from "@/utilities/helpers/dashboardFilter";
import DashboardContent from "./dashboardContent";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));
const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace, push: vi.fn(), refresh: vi.fn() }) }));

const renderDashboard = (filter: DashboardFilter = "all") => renderWithStore(<DashboardContent filter={filter} />);
const myTasksCard = () => screen.getByRole("region", { name: "My tasks" });

beforeEach(() => vi.clearAllMocks());

describe("DashboardContent", () => {
  it("a new user with no projects sees only 'Create your first project'", async () => {
    const fetchMock = mockDashboard({ summary: { ...summary, projectCount: 0, assignedOpen: 0 } });
    renderDashboard();

    expect(await screen.findByRole("button", { name: "Create your first project" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "My tasks" })).not.toBeInTheDocument();
    const asked = fetchMock.mock.calls.map(([r]) => new URL((r as Request).url).pathname);
    expect(asked).not.toContain("/api/me/tasks");
    expect(asked).not.toContain("/api/dashboard/stats");
  });

  it("greets by first name, sums up, and sends the browser's day and time zone", async () => {
    const fetchMock = mockDashboard();
    renderDashboard();

    expect(await screen.findByText("Alex")).toBeInTheDocument();
    expect(screen.getByText(/You have/)).toHaveTextContent("You have 1 overdue task and 1 due this week.");
    const summaryRequest = fetchMock.mock.calls
      .map(([r]) => new URL((r as Request).url))
      .find((url) => url.pathname === "/api/dashboard/summary");
    expect(summaryRequest?.searchParams.get("today")).toBe(today);
    expect(summaryRequest?.searchParams.get("tz")).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it("shows My tasks grouped, every other section, and the activity as sentences", async () => {
    mockDashboard();
    renderDashboard();

    const card = await screen.findByRole("region", { name: "My tasks" });
    expect(await within(card).findByRole("region", { name: /Overdue/ })).toHaveTextContent("Fix sign-in");
    expect(within(card).getByText("2 days late")).toHaveClass("text-danger");
    expect(within(card).getByRole("region", { name: /Today/ })).toHaveTextContent("Review pricing");
    expect(within(card).getByRole("region", { name: /No due date/ })).toHaveTextContent("Explore WebSockets");
    expect(await screen.findByText("Next due tomorrow · 2 overdue")).toBeInTheDocument();
    expect(await screen.findByText("3 open tasks assigned to you")).toBeInTheDocument();
    expect(await screen.findByLabelText(/^Today, .*: 1 task due$/)).toBeInTheDocument();
    const feed = await screen.findByRole("region", { name: "Team activity" });
    expect(await within(feed).findByText(/moved/)).toBeInTheDocument();
    expect(feed).toHaveTextContent("Ada moved Landing copy to Done");
    expect(feed).toHaveTextContent("Website relaunch · 12 minutes ago");
  });

  it("stat cards put their filter in the URL; clicking the active one clears it", async () => {
    mockDashboard();
    const view = renderDashboard();

    await userEvent.click(await screen.findByRole("button", { name: /^Overdue/ }));
    expect(replace).toHaveBeenLastCalledWith("/dashboard?filter=overdue", { scroll: false });

    view.rerender(<DashboardContent filter="overdue" />);
    const overdue = await screen.findByRole("button", { name: /^Overdue/ });
    expect(overdue).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(overdue);
    expect(replace).toHaveBeenLastCalledWith("/dashboard", { scroll: false });
  });

  it("filters My tasks: overdue only, this week (today included), or the week's completions", async () => {
    mockDashboard();
    const view = renderDashboard("overdue");

    await within(await screen.findByRole("region", { name: "My tasks" })).findByText("Fix sign-in");
    expect(myTasksCard()).not.toHaveTextContent("Review pricing");
    expect(within(myTasksCard()).getByRole("button", { name: "Clear the Overdue filter" })).toBeInTheDocument();

    view.rerender(<DashboardContent filter="week" />);
    expect(myTasksCard()).toHaveTextContent("Review pricing");
    expect(myTasksCard()).not.toHaveTextContent("Fix sign-in");

    view.rerender(<DashboardContent filter="done" />);
    expect(within(myTasksCard()).getByRole("region", { name: /Completed this week/ })).toHaveTextContent(
      "Set up the store"
    );
    await userEvent.click(within(myTasksCard()).getByRole("button", { name: "Clear the Completed this week filter" }));
    expect(replace).toHaveBeenLastCalledWith("/dashboard", { scroll: false });
  });

  it("ticks a task done at once (into its project's done column), and undoes it if the server refuses", async () => {
    let answer: (response: Response) => void = () => {};
    const fetchMock = mockDashboard({ onMove: () => new Promise<Response>((resolve) => (answer = resolve)) });
    renderDashboard();

    const box = await screen.findByRole("checkbox", { name: "Mark Review pricing done" });
    await userEvent.click(box);

    // Before the server answers: ticked and struck through. (The tick lands on the next render
    // after the click, not inside it, so wait for it rather than look at the very same moment.)
    const ticked = await screen.findByRole("checkbox", { name: "Mark Review pricing not done" });
    expect(ticked).toHaveAttribute("aria-checked", "true");
    expect(screen.getByText("Review pricing")).toHaveClass("line-through");
    const move = fetchMock.mock.calls.map(([r]) => r as Request).find((r) => r.method === "PATCH");
    expect(new URL(move?.url ?? "").pathname).toBe("/api/tasks/t2/move");
    expect(await move?.json()).toEqual({ columnId: "done" });

    answer(jsonResponse(500, { error: { code: "INTERNAL_ERROR", message: "Something went wrong." } }));

    expect(await screen.findByRole("checkbox", { name: "Mark Review pricing done" })).toHaveAttribute(
      "aria-checked",
      "false"
    );
    expect(screen.getByText("Review pricing")).not.toHaveClass("line-through");
  });
});

describe("DashboardContent: Next 7 days", () => {
  const strip = () => screen.findByRole("region", { name: "Next 7 days" });

  it("a day is a button; it lists that day's tasks (the same rows as its dots), and again closes them", async () => {
    mockDashboard();
    renderDashboard();
    const card = await strip();

    const today = await within(card).findByRole("button", { name: /^Today, .*: 1 task due$/ });
    expect(today).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(today);

    expect(today).toHaveAttribute("aria-pressed", "true");
    const list = within(card).getByRole("list", { name: /^Due on / });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(list).toHaveTextContent("Review pricing");
    expect(list).toHaveTextContent("Website relaunch");
    expect(within(list).getByRole("link")).toHaveAttribute("href", "/projects/p1?task=t2");

    await userEvent.click(today);
    expect(within(card).queryByRole("list", { name: /^Due on / })).not.toBeInTheDocument();
  });

  it("a day with nothing due says so, and another day switches the list", async () => {
    mockDashboard();
    renderDashboard();
    const card = await strip();
    const days = await within(card).findAllByRole("button", { pressed: false });

    await userEvent.click(days[0]);
    await userEvent.click(days[1]);

    expect(days[0]).toHaveAttribute("aria-pressed", "false");
    expect(days[1]).toHaveAttribute("aria-pressed", "true");
    expect(within(card).getByRole("status")).toHaveTextContent(/^Nothing due on \w{3} \d{1,2}$/);
  });
});

describe("DashboardContent: wording", () => {
  it("says task for exactly 1 and tasks otherwise, in the greeting and beside each stat number", async () => {
    mockDashboard({ summary: { ...summary, overdue: 2, dueThisWeek: 0, assignedOpen: 1, completedThisWeek: 0 } });
    renderDashboard();

    expect(await screen.findByText(/You have/)).toHaveTextContent("You have 2 overdue tasks and 0 due this week.");
    const statText = (label: RegExp) => screen.getByRole("button", { name: label }).textContent;
    expect(statText(/^Assigned to me/)).toContain("1task");
    expect(statText(/^Due this week/)).toContain("0tasks");
    expect(statText(/^Overdue/)).toContain("2tasks");
    expect(statText(/^Completed this week/)).toContain("0tasks");
    // The word is smaller, in the secondary colour, on the number's baseline.
    const word = within(screen.getByRole("button", { name: /^Overdue/ })).getByText("tasks");
    expect(word).toHaveClass("text-sm", "text-fg-secondary");
    expect(word.parentElement).toHaveClass("items-baseline");
  });
});

describe("DashboardContent: layout", () => {
  it("lays the cards out in rows on wide screens: My tasks | Projects, Next 7 days | priority, Completed | activity", async () => {
    mockDashboard();
    renderDashboard();
    await screen.findByRole("region", { name: "Team activity" });

    const names = screen.getAllByRole("region").map((region) => region.getAttribute("aria-labelledby"));
    expect(names.filter((name) => !name?.startsWith("my-tasks-"))).toEqual([
      "dashboard-my-tasks",
      "dashboard-projects",
      "dashboard-next-7",
      "dashboard-priority",
      "dashboard-completed",
      "dashboard-activity",
    ]);
    // One grid of two columns, the same widths as before; every cell resets its phone order.
    const grid = screen.getByRole("region", { name: "My tasks" }).parentElement?.parentElement;
    expect(grid).toHaveClass("lg:grid", "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]");
    expect(grid?.children).toHaveLength(6);
    for (const cell of grid?.children ?? []) expect(cell).toHaveClass("lg:order-none");
    // Each card fills its cell, so a row's two cards are the same height.
    expect(screen.getByRole("region", { name: "Projects" })).toHaveClass("h-full");
  });

  it("shows the page's skeleton straight away while the summary loads (never a blank page)", () => {
    mockFetch(() => new Promise<Response>(() => {}));
    renderDashboard();

    expect(screen.getByRole("status")).toHaveTextContent("Loading your dashboard");
    expect(document.querySelectorAll(".skeleton").length).toBeGreaterThan(6);
  });

  it("orders the cards for one column (phones): My tasks, Next 7 days, priority, Projects, Completed, activity", async () => {
    mockDashboard();
    renderDashboard();
    await screen.findByRole("region", { name: "Team activity" });

    const order = (name: string | RegExp) =>
      [...(screen.getByRole("region", { name }).parentElement?.classList ?? [])].find((c) => /^order-\d$/.test(c));
    expect(order("My tasks")).toBe("order-1");
    expect(order("Next 7 days")).toBe("order-2");
    expect(order(/Open work/)).toBe("order-3");
    expect(order("Projects")).toBe("order-4");
    expect(order(/Completed/)).toBe("order-5");
    expect(order("Team activity")).toBe("order-6");
  });
});

describe("DashboardContent: empty states (a project, no tasks)", () => {
  const region = (name: string) => screen.getByRole("region", { name });

  it("every card still renders and says what it's waiting for", async () => {
    mockDashboard({
      summary: {
        ...summary,
        assignedOpen: 0,
        dueThisWeek: 0,
        overdue: 0,
        oldestOverdueDays: null,
        completedThisWeek: 0,
      },
      myTasks: noTasks,
      stats: emptyStats,
      activity: [],
    });
    renderDashboard();

    expect(await screen.findByText("You're all clear.")).toBeInTheDocument();
    expect(within(myTasksCard()).getByText("Nothing is assigned to you right now.")).toBeInTheDocument();
    // "Open a board" goes to the project I opened most recently.
    expect(await within(myTasksCard()).findByRole("link", { name: "Open a board" })).toHaveAttribute(
      "href",
      "/projects/p2"
    );

    const completed = await screen.findByRole("region", { name: "Completed, last 14 days" });
    expect(
      await within(completed).findByText("Tick a task when it's done, and your progress shows up here.")
    ).toBeInTheDocument();
    expect(completed).toHaveTextContent(/^Completed, last 14 days0tasks/);
    expect(within(region("Next 7 days")).getByText("Nothing due this week.")).toBeInTheDocument();
    expect(within(region("Open work by priority")).getByText("No open work.")).toBeInTheDocument();
    expect(
      await within(region("Team activity")).findByText("When you or your teammates change something, it shows up here.")
    ).toBeInTheDocument();
  });

  it("hides Open a board when I have no project to go to", async () => {
    mockDashboard({ myTasks: noTasks, projects: [] });
    renderDashboard();

    expect(await screen.findByText("You're all clear.")).toBeInTheDocument();
    expect(within(myTasksCard()).queryByRole("link", { name: "Open a board" })).not.toBeInTheDocument();
  });

  it.each([
    ["overdue", "No overdue tasks"],
    ["week", "Nothing due this week"],
    ["done", "Nothing completed this week"],
  ] as const)("the %s filter with no matches says so, and Show all clears it", async (filter, message) => {
    mockDashboard({ myTasks: noTasks });
    renderDashboard(filter);

    expect(
      await within(await screen.findByRole("region", { name: "My tasks" })).findByText(message)
    ).toBeInTheDocument();
    await userEvent.click(within(myTasksCard()).getByRole("button", { name: "Show all" }));
    expect(replace).toHaveBeenCalledWith("/dashboard", { scroll: false });
  });
});
