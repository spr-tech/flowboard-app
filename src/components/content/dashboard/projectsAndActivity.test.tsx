import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { dashboardProjects, mockDashboard, summary, today } from "@/test/dashboardFixtures";
import { renderWithStore } from "@/test/renderWithStore";
import { ProjectProgress } from "./projectsAndActivity";

const day = { today, tz: "America/New_York" };
const calm = { ...dashboardProjects[0], id: "p2", name: "Mobile app", colour: "teal" as const, overdueCount: 0 };

beforeEach(() => vi.clearAllMocks());

describe("ProjectProgress", () => {
  it("counts all my projects beside the title, not only the 5 shown", async () => {
    mockDashboard({ summary: { ...summary, projectCount: 12 } });
    renderWithStore(<ProjectProgress day={day} />);

    const card = await screen.findByRole("region", { name: "Projects" });
    expect((await within(card).findByText("projects")).parentElement).toHaveTextContent("12 projects");
    expect(within(card).getAllByRole("listitem")).toHaveLength(1);
  });

  it("marks an at-risk project (an overdue task) with an 'At risk' pill and keeps the server's order", async () => {
    // The server puts at-risk projects first (getDashboardProjects); the card keeps that order.
    mockDashboard({ dashboardProjects: [dashboardProjects[0], calm] });
    renderWithStore(<ProjectProgress day={day} />);

    const card = await screen.findByRole("region", { name: "Projects" });
    const [atRisk, fine] = await within(card).findAllByRole("listitem");
    expect(atRisk).toHaveTextContent(/^Website relaunch/);
    const pill = within(atRisk).getByText("At risk");
    expect(pill).toHaveClass("text-danger", "bg-danger/10");
    expect(pill.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(within(atRisk).getByText(/2 overdue/)).toHaveClass("text-danger");
    expect(within(fine).queryByText("At risk")).not.toBeInTheDocument();
  });

  it("fills every progress bar lime; the square by the name keeps the project's colour", async () => {
    mockDashboard({ dashboardProjects: [dashboardProjects[0], calm] });
    renderWithStore(<ProjectProgress day={day} />);

    const bars = await screen.findAllByRole("progressbar");
    for (const bar of bars) expect(bar.firstElementChild).toHaveClass("bg-progress-fill");
    expect(bars[0]).toHaveAttribute("aria-valuenow", "40");
    const [first, second] = screen.getAllByRole("listitem");
    expect(first.querySelector(".rounded-sm")).toHaveClass("bg-project-vermilion");
    expect(second.querySelector(".rounded-sm")).toHaveClass("bg-project-teal");
  });
});
