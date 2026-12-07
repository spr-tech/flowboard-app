import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/ui/toast/toast";
import { layOutColumnsInARow, layOutColumnsInAStack, pressDragKeys, renderColumns } from "@/test/boardColumnsHarness";
import { PHONE_WIDTH, stubScreenWidth } from "@/test/matchMedia";
import { boardMembership, boardTask, projectDetail } from "@/test/projectFixtures";
import { jsonResponse } from "@/test/renderWithStore";
import { TEAM_VIEW_CARDS_HINT, TEAM_VIEW_COLUMNS_HINT } from "./boardColumns";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

const me = { id: "demo", name: "Alex Morgan", image: null };
const memberBoard = (overrides: Parameters<typeof projectDetail>[0] = {}) =>
  projectDetail({
    me: boardMembership({ role: "MEMBER", cardOrder: { todo: ["second", "mine"] } }),
    tasks: [
      boardTask("mine", { title: "My card", assignee: me }),
      boardTask("second", { title: "Second card", position: 2000 }),
      boardTask("d1", { columnId: "done", title: "Old work" }),
    ],
    ...overrides,
  });

beforeEach(() => vi.mocked(toast).mockClear());

describe("Team view: cards", () => {
  let layout: ReturnType<typeof layOutColumnsInAStack>;
  beforeEach(() => {
    stubScreenWidth(PHONE_WIDTH);
    layout = layOutColumnsInAStack();
  });
  afterEach(() => layout.mockRestore());

  it("rearranging within a column is off, with a hint; nothing is sent", async () => {
    const { writes } = await renderColumns(memberBoard(), () => jsonResponse(200, {}), { teamView: true });

    await pressDragKeys(screen.getByRole("button", { name: /^My card\./ }), ["Space", "ArrowUp", "Space"]);

    expect(toast).toHaveBeenCalledWith({ type: "info", message: TEAM_VIEW_CARDS_HINT });
    expect(writes()).toHaveLength(0);
  });

  it("moving my own task to another column still works; no drop spot is sent, so it goes to the top of my order there", async () => {
    const { writes } = await renderColumns(
      memberBoard(),
      () => jsonResponse(200, { ...boardTask("mine", { assignee: me }), columnId: "done", position: 0 }),
      { teamView: true }
    );

    await pressDragKeys(screen.getByRole("button", { name: /^My card\./ }), [
      "Space",
      "ArrowDown",
      "ArrowDown",
      "Space",
    ]);

    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(new URL(writes()[0].url).pathname).toBe("/api/tasks/mine/move");
    expect(await writes()[0].json()).toEqual({ columnId: "done" });
  });
});

describe("Team view: columns", () => {
  let layout: ReturnType<typeof layOutColumnsInARow>;
  beforeEach(() => {
    layout = layOutColumnsInARow();
  });
  afterEach(() => layout.mockRestore());

  it("rearranging columns is off too, with a hint", async () => {
    const { writes } = await renderColumns(memberBoard(), () => jsonResponse(200, {}), { teamView: true });

    await pressDragKeys(screen.getByRole("button", { name: "Move column Done" }), ["Space", "ArrowLeft", "Space"]);

    expect(toast).toHaveBeenCalledWith({ type: "info", message: TEAM_VIEW_COLUMNS_HINT });
    expect(writes()).toHaveLength(0);
  });
});

describe("the member's New badge and Add task", () => {
  it("shows New on a task that's new for me", async () => {
    const tasks = [boardTask("n", { title: "From Alex", newForMe: true }), boardTask("o", { title: "Older" })];
    await renderColumns(memberBoard({ tasks }), () => jsonResponse(200, {}));
    expect(screen.getAllByText("New")).toHaveLength(1);
  });

  it('hides Add task from members when "Members can add tasks" is off; the owner keeps it', async () => {
    const view = await renderColumns(memberBoard({ membersCanAddTasks: false }), () => jsonResponse(200, {}));
    expect(screen.queryByRole("button", { name: /^Add a task to/ })).not.toBeInTheDocument();
    view.unmount();

    await renderColumns(projectDetail({ membersCanAddTasks: false }), () => jsonResponse(200, {}));
    expect(screen.getAllByRole("button", { name: /^Add a task to/ }).length).toBeGreaterThan(0);
  });
});
