// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { BulkTaskInput } from "@/models/validations/boardValidation";
import { DEFAULT_MANAGER_PERMISSIONS } from "@/utilities/helpers/permissions";
import { prismaMock, resetPrismaMock } from "@/test/prismaMock";
import { bulkCreateTasks } from "./bulkTasks.service";

vi.mock("@/server/lib/prisma", async () => (await import("@/test/prismaMock")).prismaModule());

const NOW = new Date("2026-11-22T10:00:00Z");
const base = { pinnedAt: null, lastOpenedAt: null, joinedAt: NOW };
const owner = { ...base, role: "OWNER", permissions: null } as const;
const member = { ...base, role: "MEMBER", permissions: null } as const;
const manager = (createAndAssign: boolean) =>
  ({ ...base, role: "MANAGER", permissions: { ...DEFAULT_MANAGER_PERMISSIONS, createAndAssign } }) as const;

const columns = [
  { id: "todo", name: "To do", isDone: false },
  { id: "doing", name: "In progress", isDone: false },
  { id: "done", name: "Done", isDone: true },
];

/** The rows createManyAndReturn would send back, shuffled to prove the order is restored. */
function echoCreated() {
  prismaMock.task.createManyAndReturn.mockImplementation(((args: { data: Record<string, unknown>[] }) =>
    Promise.resolve(
      [...args.data].reverse().map((row, i) => ({
        ...row,
        id: `new${i}`,
        createdAt: NOW,
        assignee: null,
      }))
    )) as never);
}

function given(membership: unknown = owner, bottoms: Record<string, number | null> = {}) {
  prismaMock.projectMember.findUnique.mockResolvedValue(membership as never);
  prismaMock.column.findMany.mockImplementation(((args: { where: { id: { in: string[] } } }) =>
    Promise.resolve(columns.filter((c) => args.where.id.in.includes(c.id)))) as never);
  prismaMock.projectMember.findMany.mockImplementation(((args: { where: { userId: { in: string[] } } }) =>
    Promise.resolve(args.where.userId.in.filter((id) => id !== "stranger").map((userId) => ({ userId })))) as never);
  prismaMock.task.findFirst.mockImplementation(((args: { where: { columnId: string } }) => {
    const position = bottoms[args.where.columnId] ?? null;
    return Promise.resolve(position === null ? null : { position });
  }) as never);
  echoCreated();
}

const t = (title: string, columnId = "todo", extra: Partial<BulkTaskInput> = {}): BulkTaskInput => ({
  title,
  columnId,
  ...extra,
});

const createdData = () => prismaMock.task.createManyAndReturn.mock.calls[0][0]?.data as Record<string, unknown>[];

beforeEach(() => resetPrismaMock());

describe("bulkCreateTasks: who may", () => {
  it("lets the owner and a manager with Create and assign in", async () => {
    given(owner);
    await expect(bulkCreateTasks("u1", "p1", [t("A")], NOW)).resolves.toBeDefined();
    resetPrismaMock();
    given(manager(true));
    await expect(bulkCreateTasks("u1", "p1", [t("A")], NOW)).resolves.toBeDefined();
  });

  it("refuses members and managers without the switch with 403, writing nothing", async () => {
    for (const membership of [member, manager(false)]) {
      resetPrismaMock();
      given(membership);
      await expect(bulkCreateTasks("u1", "p1", [t("A")], NOW)).rejects.toMatchObject({
        status: 403,
        code: "TASK_FORBIDDEN",
      });
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    }
  });

  it("answers 404 to non-members", async () => {
    given(null);
    await expect(bulkCreateTasks("u1", "p1", [t("A")], NOW)).rejects.toMatchObject({ status: 404 });
  });
});

describe("bulkCreateTasks: checks before saving (all or nothing)", () => {
  it("refuses a column from another board, pointing at the task, and saves nothing", async () => {
    given();
    await expect(bulkCreateTasks("u1", "p1", [t("A"), t("B", "elsewhere")], NOW)).rejects.toMatchObject({
      status: 400,
      code: "COLUMN_NOT_FOUND",
      fields: { "tasks.1.columnId": "Pick a column on this board" },
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.task.createManyAndReturn).not.toHaveBeenCalled();
    expect(prismaMock.activity.create).not.toHaveBeenCalled();
  });

  it("refuses an assignee who isn't a member, pointing at the task, and saves nothing", async () => {
    given();
    const tasks = [t("A", "todo", { assigneeId: "u2" }), t("B"), t("C", "todo", { assigneeId: "stranger" })];
    await expect(bulkCreateTasks("u1", "p1", tasks, NOW)).rejects.toMatchObject({
      status: 400,
      code: "ASSIGNEE_NOT_MEMBER",
      fields: { "tasks.2.assigneeId": "Pick someone on this project" },
    });
    expect(prismaMock.task.createManyAndReturn).not.toHaveBeenCalled();
  });

  it("writes nothing when the save itself fails (one transaction)", async () => {
    given();
    prismaMock.task.createManyAndReturn.mockRejectedValue(new Error("connection lost"));
    await expect(bulkCreateTasks("u1", "p1", [t("A"), t("B")], NOW)).rejects.toThrow("connection lost");
    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(prismaMock.activity.create).not.toHaveBeenCalled();
  });
});

describe("bulkCreateTasks: what is saved", () => {
  it("puts the batch on top of each column, in the order pasted, reading each top once", async () => {
    given(owner, { todo: 3000, doing: null });
    await bulkCreateTasks("u1", "p1", [t("A"), t("B", "doing"), t("C"), t("D", "doing"), t("E")], NOW);

    // To do: A, C, E above the old first card (3000); In progress (empty): B, then D.
    expect(createdData().map((row) => [row.title, row.columnId, row.position])).toEqual([
      ["A", "todo", 0],
      ["B", "doing", 0],
      ["C", "todo", 1000],
      ["D", "doing", 1000],
      ["E", "todo", 2000],
    ]);
    expect(prismaMock.task.findFirst).toHaveBeenCalledTimes(2);
    expect(prismaMock.task.findFirst.mock.calls[0][0]?.orderBy).toEqual([
      { position: "asc" },
      { createdAt: "asc" },
      { id: "asc" },
    ]);
    expect(prismaMock.task.createManyAndReturn).toHaveBeenCalledOnce();
  });

  it("returns the new tasks in the order sent", async () => {
    given(owner, { todo: 1000 });
    const result = await bulkCreateTasks("u1", "p1", [t("A"), t("B", "doing"), t("C")], NOW);
    expect(result.tasks.map((task) => task.title)).toEqual(["A", "B", "C"]);
    expect(result.tasks[0]).toMatchObject({ newForOwner: false, takenFromPool: false, priority: "MEDIUM" });
  });

  it("saves each field like a single create by the owner", async () => {
    given();
    const tasks = [
      t("A", "todo", {
        description: "  Two pages  ",
        priority: "HIGH",
        assigneeId: "u2",
        dueDate: "2026-04-03",
      }),
      t("B", "todo", { description: "   " }),
    ];
    await bulkCreateTasks("u1", "p1", tasks, NOW);
    expect(createdData()[0]).toEqual({
      projectId: "p1",
      columnId: "todo",
      title: "A",
      description: "Two pages",
      priority: "HIGH",
      dueDate: new Date("2026-04-03T00:00:00.000Z"),
      assigneeId: "u2",
      // An empty column: B gets 1000, and A, sent first, goes above it.
      position: 0,
      createdById: "u1",
      takenFromPoolAt: null,
      seenByOwnerAt: NOW,
      newForMembers: true,
      completedAt: null,
    });
    expect(createdData()[1]).toMatchObject({ description: null, priority: "MEDIUM", assigneeId: null, dueDate: null });
  });

  it("completes tasks added straight into the done column, and only those", async () => {
    given();
    await bulkCreateTasks("u1", "p1", [t("A", "done"), t("B")], NOW);
    expect(createdData().map((row) => row.completedAt)).toEqual([NOW, null]);
  });

  it("writes one task.bulk_created Activity row with the count per column", async () => {
    given();
    await bulkCreateTasks("u1", "p1", [t("A"), t("B", "doing"), t("C")], NOW);
    expect(prismaMock.activity.create).toHaveBeenCalledOnce();
    expect(prismaMock.activity.create.mock.calls[0][0].data).toEqual({
      projectId: "p1",
      actorId: "u1",
      action: "task.bulk_created",
      meta: {
        count: 3,
        perColumn: [
          { column: "To do", count: 2 },
          { column: "In progress", count: 1 },
        ],
      },
    });
  });

  it("never writes anyone's card order (no projectMember writes)", async () => {
    given();
    await bulkCreateTasks("u1", "p1", [t("A"), t("B")], NOW);
    expect(prismaMock.projectMember.update).not.toHaveBeenCalled();
    expect(prismaMock.projectMember.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.projectMember.upsert).not.toHaveBeenCalled();
    expect(prismaMock.task.create).not.toHaveBeenCalled();
  });
});
