// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockGroupBy, prismaMock, resetPrismaMock } from "@/test/prismaMock";
import { detailRow, joinedAt, member, owner } from "@/test/projectRows";
import { createProject, DEFAULT_COLUMNS, getProject, listProjects } from "./projects.service";

vi.mock("@/server/lib/prisma", async () => (await import("@/test/prismaMock")).prismaModule());
beforeEach(() => {
  resetPrismaMock();
  prismaMock.task.findMany.mockResolvedValue([]);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

describe("listProjects", () => {
  it("returns nothing (and runs no counts) when I have no projects", async () => {
    prismaMock.projectMember.findMany.mockResolvedValue([]);

    expect(await listProjects("u1", "2026-11-21")).toEqual([]);
    expect(prismaMock.task.groupBy).not.toHaveBeenCalled();
  });

  it("builds each card from grouped counts, with my membership and 'updated' from the latest activity", async () => {
    prismaMock.projectMember.findMany.mockResolvedValue([
      {
        ...member,
        pinnedAt: new Date("2026-11-20T10:00:00Z"),
        project: {
          id: "p1",
          name: "Website relaunch",
          colour: "vermilion",
          updatedAt: new Date("2026-11-10T00:00:00Z"),
          _count: { members: 5 },
          members: [{ user: { id: "u2", name: "Alex", image: null } }],
        },
      },
    ] as never);
    // Order of the grouped queries: totals, done, overdue, next due.
    mockGroupBy(prismaMock.task.groupBy)
      .mockResolvedValueOnce([{ projectId: "p1", _count: { _all: 10 } }] as never)
      .mockResolvedValueOnce([{ projectId: "p1", _count: { _all: 4 } }] as never)
      .mockResolvedValueOnce([{ projectId: "p1", _count: { _all: 2 } }] as never)
      .mockResolvedValueOnce([{ projectId: "p1", _min: { dueDate: new Date("2026-11-23T00:00:00Z") } }] as never);
    mockGroupBy(prismaMock.activity.groupBy).mockResolvedValue([
      { projectId: "p1", _max: { createdAt: new Date("2026-11-20T08:00:00Z") } },
    ] as never);

    const [card] = await listProjects("u1", "2026-11-21");

    expect(card).toEqual({
      id: "p1",
      name: "Website relaunch",
      colour: "vermilion",
      updatedAt: "2026-11-20T08:00:00.000Z",
      taskCount: 10,
      doneCount: 4,
      overdueCount: 2,
      nextDueDate: "2026-11-23",
      memberCount: 5,
      members: [{ id: "u2", name: "Alex", image: null }],
      me: {
        role: "MEMBER",
        permissions: null,
        pinnedAt: "2026-11-20T10:00:00.000Z",
        lastOpenedAt: null,
        joinedAt: joinedAt.toISOString(),
      },
    });
  });

  it("counts overdue and next due against the viewer's own 'today'", async () => {
    prismaMock.projectMember.findMany.mockResolvedValue([
      {
        ...owner,
        project: { id: "p1", name: "P", colour: "teal", updatedAt: joinedAt, _count: { members: 1 }, members: [] },
      },
    ] as never);
    mockGroupBy(prismaMock.task.groupBy).mockResolvedValue([] as never);
    mockGroupBy(prismaMock.activity.groupBy).mockResolvedValue([] as never);

    const [card] = await listProjects("u1", "2026-11-21");

    const today = new Date("2026-11-21T00:00:00.000Z");
    expect(prismaMock.task.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ completedAt: null, dueDate: { lt: today } }) })
    );
    expect(prismaMock.task.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ completedAt: null, dueDate: { gte: today } }) })
    );
    expect(card).toMatchObject({ taskCount: 0, doneCount: 0, overdueCount: 0, nextDueDate: null });
    // Deleted tasks (soft delete) never count: totals, done ("4 of 21"), overdue, next due.
    expect(prismaMock.task.groupBy).toHaveBeenCalledTimes(4);
    for (const [args] of mockGroupBy(prismaMock.task.groupBy).mock.calls) {
      expect((args as { where: unknown }).where).toMatchObject({ deletedAt: null });
    }
    // No activity yet: "updated" falls back to the project's own timestamp.
    expect(card.updatedAt).toBe(joinedAt.toISOString());
  });
});

describe("getProject", () => {
  it("records the visit, then returns the project with its columns and my role", async () => {
    prismaMock.projectMember.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.project.findUnique.mockResolvedValue(detailRow() as never);

    const detail = await getProject("u1", "p1", new Date("2026-11-21T12:00:00Z"));

    expect(prismaMock.projectMember.updateMany).toHaveBeenCalled();
    expect(detail).toMatchObject({
      id: "p1",
      taskCount: 3,
      description: null,
      columns: [
        {
          id: "c1",
          name: "To do",
          isDone: false,
          taskCount: 2,
          createdBy: { id: "u1" },
          createdAt: joinedAt.toISOString(),
        },
        { id: "c2", createdBy: { id: "u2", name: "Sam" } },
        { id: "c3", name: "Done", isDone: true, taskCount: 1 },
      ],
      tasks: [],
      members: [
        { id: "u1", name: "Ada", image: null, role: "OWNER" },
        { id: "u2", name: "Sam", image: null, role: "MEMBER" },
      ],
      // Only Sam's column counts toward the member limit.
      memberTakeLimit: 5,
      me: { role: "OWNER", columnOrder: null },
    });
  });

  it("returns the board's tasks in the browser's shape", async () => {
    prismaMock.projectMember.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.project.findUnique.mockResolvedValue(detailRow() as never);
    prismaMock.task.findMany.mockResolvedValue([
      {
        id: "t1",
        projectId: "p1",
        columnId: "c1",
        title: "Fix login",
        description: null,
        priority: "HIGH",
        position: 1000,
        dueDate: new Date("2026-11-25T00:00:00Z"),
        completedAt: null,
        createdAt: joinedAt,
        createdById: "u2",
        takenFromPoolAt: joinedAt,
        seenByOwnerAt: null,
        assignee: { id: "u1", name: "Ada", image: null },
      },
    ] as never);

    const detail = await getProject("u1", "p1");

    expect(detail.tasks).toEqual([
      {
        id: "t1",
        columnId: "c1",
        title: "Fix login",
        description: null,
        priority: "HIGH",
        position: 1000,
        dueDate: "2026-11-25",
        assignee: { id: "u1", name: "Ada", image: null },
        completedAt: null,
        createdAt: joinedAt.toISOString(),
        createdById: "u2",
        takenFromPool: true,
        newForOwner: true,
        newForMe: false,
      },
    ]);
    expect(prismaMock.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId: "p1", deletedAt: null },
        orderBy: [{ columnId: "asc" }, { position: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      })
    );
    const projectQuery = prismaMock.project.findUnique.mock.calls[0][0] as {
      select: { columns: { orderBy: unknown } };
    };
    expect(projectQuery.select.columns.orderBy).toEqual([{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }]);
  });

  it("marks the owner's and managers' new tasks New for each member until that member opens them", async () => {
    prismaMock.projectMember.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.project.findUnique.mockResolvedValue(detailRow() as never);
    const row = (id: string, overrides: Record<string, unknown>) => ({
      id,
      projectId: "p1",
      columnId: "c1",
      title: id,
      description: null,
      priority: "MEDIUM",
      position: 1000,
      dueDate: null,
      completedAt: null,
      createdAt: joinedAt,
      createdById: "u1",
      takenFromPoolAt: null,
      seenByOwnerAt: joinedAt,
      assignee: null,
      newForMembers: true,
      seenBy: [],
      ...overrides,
    });
    prismaMock.task.findMany.mockResolvedValue([
      row("fresh", {}),
      row("opened", { seenBy: [{ userId: "u2" }] }),
      // From before the badge existed: never New, so old tasks don't flood the board.
      row("old", { newForMembers: false }),
      row("mine", { createdById: "u2" }),
    ] as never);

    const asMember = await getProject("u2", "p1");
    expect(asMember.tasks.map((task) => [task.id, task.newForMe])).toEqual([
      ["fresh", true],
      ["opened", false],
      ["old", false],
      ["mine", false],
    ]);
    // Only my own "seen" rows are loaded.
    expect(prismaMock.task.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({ seenBy: { where: { userId: "u2" }, select: { userId: true } } }),
      })
    );

    // The owner has their own badge (newForOwner) instead.
    const asOwner = await getProject("u1", "p1");
    expect(asOwner.tasks.every((task) => task.newForMe === false)).toBe(true);
  });

  it("returns a member's own column order", async () => {
    prismaMock.projectMember.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.project.findUnique.mockResolvedValue(detailRow() as never);

    const detail = await getProject("u2", "p1");

    expect(detail.me).toMatchObject({ role: "MEMBER", columnOrder: ["c3", "c1"] });
  });

  it("answers 404 to a non-member", async () => {
    prismaMock.projectMember.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.project.findUnique.mockResolvedValue(detailRow({ members: [] }) as never);

    await expect(getProject("stranger", "p1")).rejects.toMatchObject({ status: 404, code: "PROJECT_NOT_FOUND" });
  });
});

describe("createProject", () => {
  it("creates the project, my OWNER membership, the 3 default columns and an Activity row, in one transaction", async () => {
    prismaMock.project.create.mockResolvedValue({ id: "p9" } as never);
    prismaMock.project.findUnique.mockResolvedValue(detailRow({ id: "p9", name: "Mobile app" }) as never);

    const detail = await createProject("u1", { name: "Mobile app", colour: "teal" });

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.project.create).toHaveBeenCalledWith({
      data: {
        name: "Mobile app",
        description: null,
        colour: "teal",
        members: { create: { userId: "u1", role: "OWNER" } },
        // Every column has a creator: the owner made the default ones.
        columns: {
          create: [
            { name: "To do", position: 1000, isDone: false, createdById: "u1" },
            { name: "In progress", position: 2000, isDone: false, createdById: "u1" },
            { name: "Done", position: 3000, isDone: true, createdById: "u1" },
          ],
        },
      },
      select: { id: true },
    });
    expect(DEFAULT_COLUMNS.filter((column) => column.isDone)).toHaveLength(1);
    expect(prismaMock.activity.create).toHaveBeenCalledWith({
      data: { projectId: "p9", actorId: "u1", action: "project.created", meta: { name: "Mobile app" } },
    });
    expect(detail.id).toBe("p9");
  });

  it("stores the description when there is one", async () => {
    prismaMock.project.create.mockResolvedValue({ id: "p9" } as never);
    prismaMock.project.findUnique.mockResolvedValue(detailRow({ id: "p9", description: "For the launch" }) as never);

    const detail = await createProject("u1", { name: "Mobile app", colour: "teal", description: "For the launch" });

    expect(prismaMock.project.create.mock.calls[0][0].data).toMatchObject({ description: "For the launch" });
    expect(detail.description).toBe("For the launch");
  });
});
