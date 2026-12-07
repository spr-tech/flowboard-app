import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ProjectRole } from "@/models/responses/projectResponses";
import { projectSummary } from "@/test/projectFixtures";
import { renderWithStore } from "@/test/renderWithStore";
import { ProjectCard } from "./projectCard";

const renderCard = (role: ProjectRole) =>
  renderWithStore(<ProjectCard project={projectSummary("p1", { me: { role } })} today="2026-11-23" pinnedCount={0} />);

describe("ProjectCard: my role", () => {
  it.each([
    ["OWNER", "Owner"],
    ["MANAGER", "Manager"],
    ["MEMBER", "Member"],
  ] as const)("%s shows the %s badge", (role, text) => {
    renderCard(role);
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});

describe("ProjectCard: layout (QA1 B8)", () => {
  it("fills its grid cell, whatever the length of its name", () => {
    const { container } = renderWithStore(
      <ProjectCard project={projectSummary("p1", { name: "Bug test" })} today="2026-11-23" pinnedCount={0} />
    );
    expect(container.firstElementChild).toHaveClass("w-full", "min-w-0");
  });

  it("clamps a long name to two lines, keeping the whole name for hover and screen readers", () => {
    const name = "How to build a two step cake for the whole family, with icing and candles on top";
    renderWithStore(<ProjectCard project={projectSummary("p1", { name })} today="2026-11-23" pinnedCount={0} />);

    const heading = screen.getByRole("heading", { name });
    expect(heading).toHaveClass("line-clamp-2");
    expect(heading).toHaveAttribute("title", name);
  });
});
