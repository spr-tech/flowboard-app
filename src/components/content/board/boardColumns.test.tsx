import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DESKTOP_WIDTH, PHONE_WIDTH, stubScreenWidth } from "@/test/matchMedia";
import { boardMembership, boardTask, projectDetail } from "@/test/projectFixtures";
import { layOutColumnsInARow, layOutColumnsInAStack, pressDragKeys, renderColumns } from "@/test/boardColumnsHarness";
import { jsonResponse, renderWithStore } from "@/test/renderWithStore";
import type { BoardFilters } from "@/utilities/helpers/boardView";
import { collapsedColumnsKey } from "@/utilities/helpers/collapsedColumns";
import { toast } from "@/components/ui/toast/toast";
import { BoardColumns } from "./boardColumns";
import { LOCKED_CARD_LABEL } from "./taskCard";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

const filters: BoardFilters = { priority: "all", onlyMine: false, meId: "demo" };

/** Focus a column's grip handle, then Space, ArrowLeft, Space: the keyboard drag. */
async function keyboardMoveLeft(columnName: string) {
  const handle = screen.getByRole("button", { name: `Move column ${columnName}` });
  act(() => handle.focus());
  for (const code of ["Space", "ArrowLeft", "Space"]) {
    await act(async () => {
      fireEvent.keyDown(document.activeElement ?? handle, { code, key: code === "Space" ? " " : code });
      // dnd-kit measures the drop targets on the next animation frame after a key; wait for it,
      // as a person pressing keys would.
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  }
}

describe("BoardColumns: moving columns", () => {
  let layout: ReturnType<typeof layOutColumnsInARow>;
  beforeEach(() => {
    layout = layOutColumnsInARow();
  });
  afterEach(() => layout.mockRestore());

  it("the owner's keyboard move changes the team order, with the new neighbours", async () => {
    const { writes, shownOrder } = await renderColumns(projectDetail(), () =>
      jsonResponse(200, { id: "done", position: 1500 })
    );

    await keyboardMoveLeft("Done");

    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(new URL(writes()[0].url).pathname).toBe("/api/columns/done/move");
    expect(await writes()[0].json()).toEqual({ afterColumnId: "todo", beforeColumnId: "doing" });
    expect(shownOrder()).toEqual(["To do", "Done", "In progress"]);
  });

  it("a member's keyboard move changes only their own view", async () => {
    const memberBoard = projectDetail({ me: boardMembership({ role: "MEMBER" }) });
    const { writes, shownOrder } = await renderColumns(memberBoard, () =>
      jsonResponse(200, { projectId: "p1", columnOrder: ["todo", "done", "doing"] })
    );

    await keyboardMoveLeft("Done");

    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(new URL(writes()[0].url).pathname).toBe("/api/projects/p1/column-order");
    expect(await writes()[0].json()).toEqual({ columnIds: ["todo", "done", "doing"] });
    expect(shownOrder()).toEqual(["To do", "Done", "In progress"]);
  });

  it("puts the owner's column back when the move fails", async () => {
    const { writes, shownOrder } = await renderColumns(projectDetail(), () =>
      jsonResponse(500, { error: { code: "INTERNAL", message: "Something went wrong." } })
    );

    await keyboardMoveLeft("Done");

    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    await vi.waitFor(() => expect(shownOrder()).toEqual(["To do", "In progress", "Done"]));
  });
});

const toggleFor = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name} ·`) });
const bodyOf = (toggle: HTMLElement) => document.getElementById(toggle.getAttribute("aria-controls") ?? "");

describe("BoardColumns on a phone (under md)", () => {
  let layout: ReturnType<typeof layOutColumnsInAStack>;
  beforeEach(() => {
    stubScreenWidth(PHONE_WIDTH);
    layout = layOutColumnsInAStack();
  });
  afterEach(() => {
    layout.mockRestore();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  const board = () =>
    projectDetail({
      tasks: [
        boardTask("a", { title: "Write copy" }),
        boardTask("d1", { columnId: "done", title: "Old work" }),
        boardTask("d2", { columnId: "done", title: "Older work", position: 2000 }),
      ],
    });

  it("stacks the columns in my order, each header a fold toggle; only the done column starts folded", async () => {
    const memberBoard = { ...board(), me: boardMembership({ role: "MEMBER", columnOrder: ["done", "todo", "doing"] }) };
    const { shownOrder } = await renderColumns(memberBoard, () => jsonResponse(200, {}));

    expect(shownOrder()).toEqual(["Done", "To do", "In progress"]);
    const row = screen.getAllByRole("region")[0].parentElement;
    expect(row).toHaveClass("flex-col", "md:flex-row");
    expect(toggleFor("To do")).toHaveAttribute("aria-expanded", "true");
    expect(toggleFor("In progress")).toHaveAttribute("aria-expanded", "true");
    const done = toggleFor("Done");
    expect(done).toHaveAttribute("aria-expanded", "false");
    expect(done).toHaveTextContent("Done · 2 tasks");
    expect(bodyOf(done)).toHaveAttribute("inert");
    expect(bodyOf(toggleFor("To do"))).not.toHaveAttribute("inert");
    // The grip handle and the menu stay separate buttons.
    expect(screen.getByRole("button", { name: "Move column Done" })).not.toBe(done);
  });

  it("the toggle folds and unfolds, and the choice is remembered for this project", async () => {
    const view = await renderColumns(board(), () => jsonResponse(200, {}));

    fireEvent.click(toggleFor("To do"));
    fireEvent.click(toggleFor("Done"));
    expect(toggleFor("To do")).toHaveAttribute("aria-expanded", "false");
    expect(bodyOf(toggleFor("To do"))).toHaveAttribute("inert");
    expect(toggleFor("Done")).toHaveAttribute("aria-expanded", "true");
    view.unmount();

    await renderColumns(board(), () => jsonResponse(200, {}));
    expect(toggleFor("To do")).toHaveAttribute("aria-expanded", "false");
    expect(toggleFor("Done")).toHaveAttribute("aria-expanded", "true");
  });

  it("ignores remembered columns that no longer exist", async () => {
    window.localStorage.setItem(collapsedColumnsKey("p1"), JSON.stringify({ gone: true, doing: true }));
    await renderColumns(board(), () => jsonResponse(200, {}));

    expect(toggleFor("In progress")).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggleFor("In progress"));

    expect(JSON.parse(window.localStorage.getItem(collapsedColumnsKey("p1")) ?? "")).toEqual({ doing: false });
  });

  it("a card dropped on a folded column's header goes to the bottom of that column", async () => {
    const { writes } = await renderColumns(board(), () =>
      jsonResponse(200, { ...boardTask("a"), columnId: "done", position: 3000 })
    );
    const card = screen.getByRole("button", { name: /^Write copy\./ });

    // Down past In progress onto the folded Done header: it lights up as the drop target.
    await pressDragKeys(card, ["Space", "ArrowDown", "ArrowDown"]);
    const doneHeader = toggleFor("Done").closest("header");
    expect(doneHeader).toHaveClass("outline-dashed");
    expect(toggleFor("To do").closest("header")).not.toHaveClass("outline-dashed");
    await pressDragKeys(card, ["Space"]);

    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(new URL(writes()[0].url).pathname).toBe("/api/tasks/a/move");
    expect(await writes()[0].json()).toEqual({ columnId: "done", afterTaskId: "d2" });
  });

  it("columns move up and down with the arrow keys", async () => {
    const { writes, shownOrder } = await renderColumns(board(), () =>
      jsonResponse(200, { id: "done", position: 1500 })
    );

    await pressDragKeys(screen.getByRole("button", { name: "Move column Done" }), ["Space", "ArrowUp", "Space"]);

    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(new URL(writes()[0].url).pathname).toBe("/api/columns/done/move");
    expect(shownOrder()).toEqual(["To do", "Done", "In progress"]);
  });
});

describe("BoardColumns from md up", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the horizontal row, now snapping to columns with the slim scrollbar", async () => {
    stubScreenWidth(DESKTOP_WIDTH);
    await renderColumns(projectDetail(), () => jsonResponse(200, {}));

    const row = screen.getAllByRole("region")[0].parentElement;
    expect(row).toHaveClass("md:flex-row", "md:overflow-x-auto", "md:snap-x", "md:*:snap-start", "board-scrollbar");
    for (const column of screen.getAllByRole("region")) expect(column).toHaveClass("md:w-[300px]");
  });

  it("keeps every column open and reachable, even one folded on a phone", async () => {
    stubScreenWidth(DESKTOP_WIDTH);
    window.localStorage.setItem(collapsedColumnsKey("p1"), JSON.stringify({ todo: true }));
    await renderColumns(projectDetail(), () => jsonResponse(200, {}));

    for (const name of ["To do", "In progress", "Done"]) {
      const toggle = toggleFor(name);
      // The phone toggle is hidden by CSS from md up; the body is forced open there and never inert.
      expect(toggle).toHaveClass("md:hidden");
      expect(bodyOf(toggle)).toHaveClass("md:grid-rows-[1fr]");
      expect(bodyOf(toggle)).not.toHaveAttribute("inert");
    }
    window.localStorage.clear();
  });
});

describe("BoardColumns: who may move which card", () => {
  let layout: ReturnType<typeof layOutColumnsInAStack>;
  beforeEach(() => {
    stubScreenWidth(PHONE_WIDTH);
    layout = layOutColumnsInAStack();
    vi.mocked(toast).mockClear();
  });
  afterEach(() => {
    layout.mockRestore();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  const me = { id: "demo", name: "Alex Morgan", image: null };
  const sam = { id: "sam", name: "Sam Rivera", image: null };
  const memberBoard = () =>
    projectDetail({
      me: boardMembership({ role: "MEMBER" }),
      tasks: [
        boardTask("mine", { title: "My card", assignee: me }),
        boardTask("theirs", { title: "Their card", assignee: sam, position: 2000 }),
        boardTask("d1", { columnId: "done", title: "Old work" }),
      ],
    });

  it("a member sees a lock on cards they can't move between columns, and none on their own", async () => {
    await renderColumns(memberBoard(), () => jsonResponse(200, {}));

    const theirs = screen.getByRole("button", { name: /^Their card\./ });
    const mine = screen.getByRole("button", { name: /^My card\./ });
    expect(within(theirs).getByRole("img", { name: LOCKED_CARD_LABEL })).toBeInTheDocument();
    expect(mine.querySelector("svg[aria-label]")).toBeNull();
    expect(theirs).toHaveAccessibleName(/Space to reorder/);
  });

  it("a card a member can't move snaps back with the reason; nothing is sent", async () => {
    const { writes } = await renderColumns(memberBoard(), () => jsonResponse(200, {}));
    const card = screen.getByRole("button", { name: /^Their card\./ });

    await pressDragKeys(card, ["Space", "ArrowDown", "ArrowDown", "Space"]);

    expect(toast).toHaveBeenCalledWith({ type: "error", message: "You can only move tasks assigned to you." });
    expect(writes()).toHaveLength(0);
    expect(screen.getAllByRole("region")[0]).toContainElement(card);
  });

  it("a member's own card moves to another column", async () => {
    const { writes } = await renderColumns(memberBoard(), () =>
      jsonResponse(200, { ...boardTask("mine", { assignee: me }), columnId: "done", position: 0 })
    );
    const card = screen.getByRole("button", { name: /^My card\./ });

    await pressDragKeys(card, ["Space", "ArrowDown", "ArrowDown", "Space"]);

    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(new URL(writes()[0].url).pathname).toBe("/api/tasks/mine/move");
    expect(await writes()[0].json()).toEqual({ columnId: "done", afterTaskId: "d1" });
  });

  it("the owner sees the New badge on a member's new task; members don't", async () => {
    const tasks = [boardTask("n", { title: "From Sam", newForOwner: true })];
    const view = await renderColumns(projectDetail({ tasks }), () => jsonResponse(200, {}));
    expect(screen.getByText("New")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: LOCKED_CARD_LABEL })).not.toBeInTheDocument();
    view.unmount();

    await renderColumns(projectDetail({ tasks, me: boardMembership({ role: "MEMBER" }) }), () => jsonResponse(200, {}));
    expect(screen.queryByText("New")).not.toBeInTheDocument();
  });

  it("a member's quick add asks for the description and an optional due date that can't change later", async () => {
    await renderColumns(memberBoard(), () => jsonResponse(201, {}));

    fireEvent.click(screen.getByRole("button", { name: "Add a task to To do" }));

    expect(screen.getByPlaceholderText(/What needs doing, and why\?/)).toBeInTheDocument();
    expect(screen.getByLabelText("Due date (optional)")).toHaveAccessibleDescription("You can't change this later");
  });
});

describe("BoardColumns: opening a card (QA1 B1)", () => {
  const board = projectDetail({ tasks: [boardTask("a", { title: "Fix login" })] });

  function renderBoard() {
    const onOpenTask = vi.fn();
    renderWithStore(
      <BoardColumns project={board} filters={filters} meId="demo" today="2026-11-22" onOpenTask={onOpenTask} />
    );
    const card = screen.getByRole("button", { name: /^Fix login\. Press Enter to open/ });
    return { onOpenTask, card };
  }

  it("a single click (press and release without moving) opens the task", () => {
    const { onOpenTask, card } = renderBoard();

    fireEvent.mouseDown(card, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseUp(card, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.click(card);

    expect(onOpenTask).toHaveBeenCalledTimes(1);
    expect(onOpenTask).toHaveBeenCalledWith("a");
  });

  it("Enter opens it from the keyboard", () => {
    const { onOpenTask, card } = renderBoard();

    fireEvent.keyDown(card, { key: "Enter", code: "Enter" });

    expect(onOpenTask).toHaveBeenCalledWith("a");
  });
});

describe("BoardColumns: due chips on done tasks (QA1 B6)", () => {
  it("shows no late badge in the done column, but a neutral Done late when finished after the due day", () => {
    const board = projectDetail({
      tasks: [
        boardTask("late-open", { title: "Open and late", columnId: "todo", dueDate: "2026-11-19" }),
        boardTask("late-done", {
          title: "Done after due",
          columnId: "done",
          dueDate: "2026-11-19",
          completedAt: "2026-11-21T15:00:00.000Z",
        }),
        boardTask("on-time", {
          title: "Done on time",
          columnId: "done",
          dueDate: "2026-11-25",
          completedAt: "2026-11-21T15:00:00.000Z",
        }),
      ],
    });
    renderWithStore(
      <BoardColumns project={board} filters={filters} meId="demo" today="2026-11-22" onOpenTask={vi.fn()} />
    );

    const done = screen.getByRole("region", { name: /^Done/ });
    expect(within(done).queryByText(/^\d+d late$/)).toBeNull();
    expect(within(done).getAllByText("Done late")).toHaveLength(1);
    expect(within(screen.getByRole("region", { name: /^To do/ })).getByText("3d late")).toBeInTheDocument();
  });

  it("wraps a long unbroken word in a card title inside the card (QA1 B2)", () => {
    const word = "x".repeat(100);
    const board = projectDetail({ tasks: [boardTask("long", { title: word })] });
    renderWithStore(
      <BoardColumns project={board} filters={filters} meId="demo" today="2026-11-22" onOpenTask={vi.fn()} />
    );

    expect(screen.getByText(word)).toHaveClass("wrap-anywhere");
  });
});
