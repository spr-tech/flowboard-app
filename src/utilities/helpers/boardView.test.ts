import { describe, expect, it } from "vitest";

import type { BoardTask } from "@/models/responses/boardResponses";
import {
  columnTasks,
  dropNeighbours,
  dueChip,
  finishedLate,
  orderedColumn,
  reorderedColumn,
  type BoardFilters,
} from "./boardView";

const task = (id: string, overrides: Partial<BoardTask> = {}): BoardTask => ({
  id,
  columnId: "todo",
  title: id,
  description: null,
  priority: "MEDIUM",
  position: 1000,
  dueDate: null,
  assignee: null,
  completedAt: null,
  createdAt: "2026-11-01T00:00:00.000Z",
  createdById: "me",
  takenFromPool: false,
  newForOwner: false,
  ...overrides,
});

const none: BoardFilters = { priority: "all", onlyMine: false, meId: "me" };
const ids = (tasks: BoardTask[]) => tasks.map((t) => t.id);

describe("columnTasks", () => {
  const tasks = [
    task("b", { position: 2000, priority: "HIGH", assignee: { id: "me", name: "Me", image: null } }),
    task("a", { position: 1000 }),
    task("c", { position: 1500, priority: "HIGH" }),
    task("other", { columnId: "done" }),
  ];

  it("lists the column's own tasks by position", () => {
    expect(ids(columnTasks(tasks, "todo", none))).toEqual(["a", "c", "b"]);
  });

  it("applies the priority filter and only my tasks", () => {
    expect(ids(columnTasks(tasks, "todo", { ...none, priority: "HIGH" }))).toEqual(["c", "b"]);
    expect(ids(columnTasks(tasks, "todo", { ...none, onlyMine: true }))).toEqual(["b"]);
    expect(ids(columnTasks(tasks, "todo", { ...none, onlyMine: true, meId: null }))).toEqual([]);
  });
});

describe("dropNeighbours", () => {
  const others = [{ id: "a" }, { id: "b" }];

  it("names the cards above and below the drop", () => {
    expect(dropNeighbours(others, 1)).toEqual({ afterTaskId: "a", beforeTaskId: "b" });
  });

  it("has only a card below at the top, only above at the bottom, and none in an empty column", () => {
    expect(dropNeighbours(others, 0)).toEqual({ beforeTaskId: "a" });
    expect(dropNeighbours(others, 2)).toEqual({ afterTaskId: "b" });
    expect(dropNeighbours([], 0)).toEqual({});
  });
});

describe("dueChip", () => {
  const today = "2026-11-22";

  it.each([
    ["2026-11-19", "3d late", "late"],
    ["2026-11-22", "Today", "today"],
    ["2026-11-23", "Tomorrow", "soon"],
    ["2026-11-30", "30 Nov", "later"],
    ["2027-01-04", "4 Jan 2027", "later"],
  ])("%s reads %s", (due, label, tone) => {
    expect(dueChip(due, today)).toEqual({ label, tone });
  });
});

describe("my own card order", () => {
  const tasks = [task("a", { position: 1000 }), task("b", { position: 2000 }), task("c", { position: 3000 })];

  it("shows my order, with a new card at its team position, and filters after ordering", () => {
    const withNew = [...tasks, task("n", { position: 1500 })].map((t) =>
      t.id === "a" ? { ...t, priority: "LOW" as const } : t
    );
    expect(ids(orderedColumn(withNew, "todo", { todo: ["c", "a", "b"] }))).toEqual(["c", "a", "n", "b"]);
    expect(
      ids(columnTasks(withNew, "todo", { ...none, cardOrder: { todo: ["c", "a", "b"] }, priority: "MEDIUM" }))
    ).toEqual(["c", "n", "b"]);
  });

  it("reorders the whole column for a drop on a card, or at the bottom", () => {
    expect(reorderedColumn(tasks, "todo", null, "c", "a")).toEqual(["c", "a", "b"]);
    expect(reorderedColumn(tasks, "todo", { todo: ["c", "a", "b"] }, "c", null)).toEqual(["a", "b", "c"]);
    expect(reorderedColumn(tasks, "todo", null, "a", "a")).toEqual(["a", "b", "c"]);
  });
});

describe("orderedColumn: ties and personal order", () => {
  it("breaks position ties by createdAt, then id, the same way every time", () => {
    const tied = [
      task("z", { position: 2000, createdAt: "2026-11-02T00:00:00.000Z" }),
      task("y", { position: 2000, createdAt: "2026-11-01T00:00:00.000Z" }),
      task("b", { position: 2000, createdAt: "2026-11-01T00:00:00.000Z" }),
      task("a", { position: 1000, createdAt: "2026-11-09T00:00:00.000Z" }),
    ];
    const expected = ["a", "b", "y", "z"];
    for (let i = 0; i < tied.length; i += 1) {
      const rotated = [...tied.slice(i), ...tied.slice(0, i)];
      expect(ids(orderedColumn(rotated, "todo"))).toEqual(expected);
      expect(ids(orderedColumn([...rotated].reverse(), "todo"))).toEqual(expected);
    }
  });

  it("slots bulk-added cards into a personal order without changing the stored list", () => {
    const team = ["A", "B", "C", "D", "E", "F"].map((id, i) => task(id, { position: (i + 1) * 1000 }));
    const cardOrder = { todo: ["C", "A", "B"] };
    const stored = [...cardOrder.todo];

    expect(ids(orderedColumn(team, "todo", cardOrder))).toEqual(["C", "D", "E", "F", "A", "B"]);
    expect(cardOrder.todo).toEqual(stored);
  });
});

describe("new tasks on top", () => {
  // The team order: a, b, c. My own order: c, a, b.
  const tasks = [task("a", { position: 1000 }), task("b", { position: 2000 }), task("c", { position: 3000 })];
  const cardOrder = { todo: ["c", "a", "b"] };

  it("shows a new task (above the team's first card) first, for the team order and for my own", () => {
    const withNew = [...tasks, task("n", { position: 0 })];
    expect(ids(orderedColumn(withNew, "todo"))).toEqual(["n", "a", "b", "c"]);
    expect(ids(orderedColumn(withNew, "todo", cardOrder))).toEqual(["n", "c", "a", "b"]);
  });

  it("shows a bulk batch on top in the order pasted, before my saved order", () => {
    // The server hands out 1000 steps above the old first card: first pasted is topmost.
    const withBatch = [
      ...tasks,
      task("p3", { position: 0 }),
      task("p1", { position: -2000 }),
      task("p2", { position: -1000 }),
    ];
    expect(ids(orderedColumn(withBatch, "todo", cardOrder))).toEqual(["p1", "p2", "p3", "c", "a", "b"]);
    expect(cardOrder.todo).toEqual(["c", "a", "b"]);
  });
});

describe("finishedLate (tests run in America/New_York)", () => {
  it("is true only when finished after the due day, in my own zone", () => {
    // 1 Dec 23:30 in New York is already 2 Dec in UTC: still on time for a 1 Dec due date.
    expect(finishedLate("2026-12-01", "2026-12-02T04:30:00.000Z")).toBe(false);
    expect(finishedLate("2026-12-01", "2026-12-02T15:00:00.000Z")).toBe(true);
    expect(finishedLate("2026-12-05", "2026-12-02T15:00:00.000Z")).toBe(false);
  });

  it("is false without a due date or a completion", () => {
    expect(finishedLate(null, "2026-12-02T15:00:00.000Z")).toBe(false);
    expect(finishedLate("2026-12-01", null)).toBe(false);
  });
});
