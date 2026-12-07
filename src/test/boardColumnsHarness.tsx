// The board's columns in a test: rendered from the RTK Query cache like the page, with fake layouts
// so dnd-kit's keyboard sensor has somewhere to move to (jsdom lays nothing out).
import { act, fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

import { BoardColumns } from "@/components/content/board/boardColumns";
import type { ProjectDetail } from "@/models/responses/projectResponses";
import { projectsService } from "@/services/projectsService";
import type { BoardFilters } from "@/utilities/helpers/boardView";
import { jsonResponse, mockFetch, renderWithStore } from "./renderWithStore";

const filters: BoardFilters = { priority: "all", onlyMine: false, meId: "demo", hiddenIds: [] };
const COLUMN_WIDTH = 320;

/**
 * jsdom lays nothing out, so dnd-kit's keyboard sensor would find nothing to move to. Give each
 * column (and everything inside it) a box by its place in the row, 320px apart.
 */
export function layOutColumnsInARow() {
  const box = (left: number, width: number) => ({
    x: left,
    y: 0,
    left,
    top: 0,
    width,
    height: 400,
    right: left + width,
    bottom: 400,
    toJSON: () => ({}),
  });
  return vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const sections = Array.from(document.querySelectorAll("section[aria-label]"));
    // The scrolling row holds every column: it spans them all.
    if (this.contains(sections[0] ?? null) && !this.matches("section")) return box(0, sections.length * COLUMN_WIDTH);
    // A column and everything inside it; the drag overlay (outside the columns) starts where the
    // dragged column, the one holding focus, is.
    const section = this.closest("section[aria-label]") ?? document.activeElement?.closest("section[aria-label]");
    return box(section ? sections.indexOf(section) * COLUMN_WIDTH : 0, 300);
  });
}

export async function renderColumns(
  project: ProjectDetail,
  answer: () => Response,
  options: { teamView?: boolean } = {}
) {
  const fetchMock = mockFetch((request) => (request.method === "GET" ? jsonResponse(200, project) : answer()));
  const view = renderWithStore(<div />);
  await view.store.dispatch(projectsService.endpoints.getProject.initiate("p1"));
  // The component reads the board from the cache, like the page does.
  const Live = () => {
    const board = projectsService.endpoints.getProject.useQueryState("p1").data ?? project;
    return (
      <BoardColumns
        project={board}
        filters={filters}
        meId="demo"
        today="2026-11-22"
        onOpenTask={vi.fn()}
        teamView={options.teamView}
      />
    );
  };
  view.rerender(<Live />);
  const writes = () => fetchMock.mock.calls.map(([r]) => r as Request).filter((r) => r.method !== "GET");
  const shownOrder = () => screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"));
  return { ...view, writes, shownOrder };
}

/**
 * The phone layout as jsdom can't draw it: columns 500px apart down the page, each with its header
 * on top (36px) and its cards and card area below it.
 */
export function layOutColumnsInAStack() {
  const box = (top: number, height: number) => ({
    x: 0,
    y: top,
    left: 0,
    top,
    width: 358,
    height,
    right: 358,
    bottom: top + height,
    toJSON: () => ({}),
  });
  return vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const sections = Array.from(document.querySelectorAll("section[aria-label]"));
    if (this.contains(sections[0] ?? null) && !this.matches("section")) return box(0, sections.length * 500);
    const section = this.closest("section[aria-label]") ?? document.activeElement?.closest("section[aria-label]");
    const top = section ? sections.indexOf(section) * 500 : 0;
    if (this.matches("section")) return box(top, 400);
    if (this.closest("header")) return box(top, 36);
    return box(top + 50, 300);
  });
}

/** Keyboard drag from an element: each key, then a wait for dnd-kit's measuring frame. */
export async function pressDragKeys(start: HTMLElement, codes: string[]) {
  act(() => start.focus());
  for (const code of codes) {
    await act(async () => {
      fireEvent.keyDown(document.activeElement ?? start, { code, key: code === "Space" ? " " : code });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  }
}
