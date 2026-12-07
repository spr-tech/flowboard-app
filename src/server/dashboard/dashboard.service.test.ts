// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prismaMock, resetPrismaMock } from "@/test/prismaMock";
import { getDashboardProjects, getMyTasks, getStats, getSummary } from "./dashboard.service";

vi.mock("@/server/lib/prisma", async () => (await import("@/test/prismaMock")).prismaModule());
vi.mock("@/server/projects/projects.service", () => ({ listProjects: vi.fn() }));
const { listProjects } = await import("@/server/projects/projects.service");

const today = "2026-11-23";
const lagos = { today, tz: "Africa/Lagos" };
const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
const project = { id: "p1", name: "Website relaunch", colour: "vermilion" };

beforeEach(() => resetPrismaMock());

describe("getSummary", () => {
  it("counts my open work against the browser's today, and completions by its local days", async () => {
    prismaMock.user.findUniqueOrThrow.mockResolvedValue({ name: "Alex Morgan" } as never);
    prismaMock.projectMember.count.mockResolvedValue(3);
    prismaMock.task.findMany
      .mockResolvedValueOnce([
        { dueDate: day("2026-11-21"), projectId: "p1" }, // 2 days late
        { dueDate: day("2026-11-22"), projectId: "p1" }, // 1 day late
        { dueDate: day("2026-11-23"), projectId: "p2" }, // today
        { dueDate: day("2026-11-29"), projectId: "p2" }, // 6 days on: this week
        { dueDate: day("2026-11-30"), projectId: "p2" }, // later
        { dueDate: null, projectId: "p3" },
      ] as never)
      .mockResolvedValueOnce([
        { completedAt: new Date("2026-11-23T23:30:00Z") }, // the 24th in Lagos: not yet
        { completedAt: new Date("2026-11-23T10:00:00Z") }, // today
        { completedAt: new Date("2026-11-16T23:30:00Z") }, // the 17th in Lagos: first day of the week
        { completedAt: new Date("2026-11-16T22:30:00Z") }, // the 16th: too old
      ] as never);

    expect(await getSummary("me", lagos)).toEqual({
      firstName: "Alex",
      projectCount: 3,
      assignedOpen: 6,
      assignedProjectCount: 3,
      dueThisWeek: 2,
      overdue: 2,
      oldestOverdueDays: 2,
      completedThisWeek: 2,
    });
  });

  it("says nothing is overdue when nothing is", async () => {
    prismaMock.user.findUniqueOrThrow.mockResolvedValue({ name: null } as never);
    prismaMock.projectMember.count.mockResolvedValue(0);
    prismaMock.task.findMany.mockResolvedValue([]);

    expect(await getSummary("new", lagos)).toMatchObject({
      firstName: null,
      projectCount: 0,
      overdue: 0,
      oldestOverdueDays: null,
    });
  });
});

describe("getMyTasks", () => {
  const task = (id: string, due: string | null, extra: object = {}) => ({
    id,
    title: `Task ${id}`,
    priority: "MEDIUM",
    dueDate: due ? day(due) : null,
    completedAt: null,
    columnId: "todo",
    createdById: "alex",
    project: { ...project, members: [{ role: "MEMBER", permissions: null }] },
    ...extra,
  });

  beforeEach(() => {
    prismaMock.column.findMany.mockResolvedValue([
      { id: "todo", projectId: "p1", isDone: false },
      { id: "doing", projectId: "p1", isDone: false },
      { id: "done", projectId: "p1", isDone: true },
    ] as never);
  });

  it("groups by due date in the design's order, leaving out empty groups", async () => {
    prismaMock.task.findMany.mockResolvedValue([
      task("later", "2026-12-10"),
      task("none", null),
      task("late", "2026-11-20"),
      task("week", "2026-11-25"),
      task("today-low", "2026-11-23", { priority: "LOW" }),
      task("today-high", "2026-11-23", { priority: "HIGH" }),
    ] as never);

    const { groups } = await getMyTasks("me", lagos);

    expect(groups.map((group) => [group.key, group.tasks.map((t) => t.id)])).toEqual([
      ["overdue", ["late"]],
      ["today", ["today-high", "today-low"]],
      ["week", ["week"]],
      ["later", ["later"]],
      ["none", ["none"]],
    ]);
    expect(groups[0].tasks[0].project).toEqual({
      ...project,
      me: { role: "MEMBER", permissions: null },
      doneColumnId: "done",
      reopenColumnId: "todo",
    });
  });

  it("never lists a completed task under Overdue, Today or This week (QA1 B3); the week's completions do", async () => {
    prismaMock.task.findMany.mockResolvedValue([
      task("ticked", "2026-11-23", { completedAt: new Date("2026-11-23T08:00:00Z"), columnId: "done" }),
      task("late-but-done", "2026-11-20", { completedAt: new Date("2026-11-23T09:00:00Z"), columnId: "done" }),
      task("yesterday", "2026-11-20", { completedAt: new Date("2026-11-22T12:00:00Z"), columnId: "done" }),
      task("open", "2026-11-23"),
    ] as never);

    const { groups, completedThisWeek } = await getMyTasks("me", lagos);

    expect(groups.map((group) => group.key)).toEqual(["today"]);
    expect(groups[0].tasks.map((t) => t.id)).toEqual(["open"]);
    expect(completedThisWeek.map((t) => t.id)).toEqual(["late-but-done", "ticked", "yesterday"]);
  });
});

describe("getStats", () => {
  it("counts completions per local day for 14 days, open work by priority, and the next 7 days", async () => {
    prismaMock.task.findMany
      .mockResolvedValueOnce([
        { completedAt: new Date("2026-11-23T09:00:00Z") },
        { completedAt: new Date("2026-11-22T23:30:00Z") }, // the 23rd in Lagos
        { completedAt: new Date("2026-11-10T12:00:00Z") }, // the first of the 14 days
        { completedAt: new Date("2026-11-09T12:00:00Z") }, // too old
      ] as never)
      .mockResolvedValueOnce([
        { id: "t1", title: "Ship", priority: "HIGH", dueDate: day("2026-11-23"), project },
        { id: "t2", title: "Plan", priority: "HIGH", dueDate: day("2026-11-29"), project },
        { id: "t3", title: "Tidy", priority: "LOW", dueDate: day("2026-11-30"), project },
        { id: "t4", title: "Explore", priority: "MEDIUM", dueDate: null, project },
      ] as never);

    const stats = await getStats("me", lagos);

    expect(stats.completedPerDay).toHaveLength(14);
    expect(stats.completedPerDay[0]).toEqual({ date: "2026-11-10", count: 1 });
    expect(stats.completedPerDay[13]).toEqual({ date: "2026-11-23", count: 2 });
    expect(stats.completedPerDay.reduce((sum, d) => sum + d.count, 0)).toBe(3);
    expect(stats.openByPriority).toEqual({ HIGH: 2, MEDIUM: 1, LOW: 1 });
    expect(stats.next7Days.map((d) => d.date)).toEqual([
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
    ]);
    expect(stats.next7Days.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 0, 1]);
    // Each day's list is the same rows as its dots.
    for (const day of stats.next7Days) expect(day.tasks).toHaveLength(day.count);
    expect(stats.next7Days[0].tasks).toEqual([{ id: "t1", title: "Ship", priority: "HIGH", project }]);
  });

  it("lists a day's tasks by priority, then title", async () => {
    prismaMock.task.findMany.mockResolvedValueOnce([] as never).mockResolvedValueOnce([
      { id: "a", title: "Zebra", priority: "LOW", dueDate: day("2026-11-24"), project },
      { id: "b", title: "Beta", priority: "HIGH", dueDate: day("2026-11-24"), project },
      { id: "c", title: "Alpha", priority: "HIGH", dueDate: day("2026-11-24"), project },
    ] as never);

    const stats = await getStats("me", lagos);

    expect(stats.next7Days[1].tasks.map((t) => t.title)).toEqual(["Alpha", "Beta", "Zebra"]);
  });
});

describe("deleted tasks", () => {
  it("never reach the summary, My tasks or the stats (every task query skips deletedAt)", async () => {
    prismaMock.user.findUniqueOrThrow.mockResolvedValue({ name: "Alex Morgan" } as never);
    prismaMock.projectMember.count.mockResolvedValue(0);
    prismaMock.task.findMany.mockResolvedValue([]);
    prismaMock.column.findMany.mockResolvedValue([]);

    await getSummary("me", lagos);
    await getMyTasks("me", lagos);
    await getStats("me", lagos);

    expect(prismaMock.task.findMany).toHaveBeenCalledTimes(5);
    for (const [args] of prismaMock.task.findMany.mock.calls) {
      expect(args?.where).toMatchObject({ deletedAt: null });
    }
  });
});

describe("getDashboardProjects", () => {
  const summary = (id: string, me: object) => ({
    id,
    name: id,
    colour: "lime",
    description: null,
    updatedAt: "2026-11-20T00:00:00Z",
    taskCount: 4,
    doneCount: 1,
    overdueCount: 0,
    nextDueDate: null,
    memberCount: 1,
    members: [],
    me: { role: "OWNER", pinnedAt: null, lastOpenedAt: null, joinedAt: "2026-11-01T00:00:00Z", ...me },
  });

  it("orders like the sidebar (pinned first, then most recently opened) and keeps 5", async () => {
    vi.mocked(listProjects).mockResolvedValue([
      summary("a", { lastOpenedAt: "2026-11-20T00:00:00Z" }),
      summary("b", { lastOpenedAt: "2026-11-22T00:00:00Z" }),
      summary("pinned", { pinnedAt: "2026-11-02T00:00:00Z" }),
      summary("c", {}),
      summary("d", {}),
      summary("e", {}),
    ] as never);

    const rows = await getDashboardProjects("me", lagos);

    expect(rows.map((row) => row.id)).toEqual(["pinned", "b", "a", "c", "d"]);
    expect(rows[0]).toEqual({
      id: "pinned",
      name: "pinned",
      colour: "lime",
      taskCount: 4,
      doneCount: 1,
      overdueCount: 0,
      nextDueDate: null,
      members: [],
    });
    expect(listProjects).toHaveBeenCalledWith("me", today);
  });

  it("puts at-risk projects first, most overdue first, even one the sidebar's order would leave out", async () => {
    vi.mocked(listProjects).mockResolvedValue([
      summary("a", { lastOpenedAt: "2026-11-20T00:00:00Z" }),
      summary("b", { lastOpenedAt: "2026-11-22T00:00:00Z" }),
      { ...summary("late-1", { lastOpenedAt: "2026-11-21T00:00:00Z" }), overdueCount: 1 },
      summary("c", {}),
      summary("d", {}),
      { ...summary("late-3", {}), overdueCount: 3 },
    ] as never);

    const rows = await getDashboardProjects("me", lagos);

    expect(rows.map((row) => row.id)).toEqual(["late-3", "late-1", "b", "a", "c"]);
  });
});
