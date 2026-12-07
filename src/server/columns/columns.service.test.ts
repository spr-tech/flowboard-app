// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prismaMock, resetPrismaMock } from "@/test/prismaMock";
import { ALL_ON } from "@/test/taskFixtures";
import { DEFAULT_MANAGER_PERMISSIONS, type ManagerPermissions } from "@/utilities/helpers/permissions";
import { createColumn, deleteColumn, moveColumn, updateColumn } from "./columns.service";

vi.mock("@/server/lib/prisma", async () => (await import("@/test/prismaMock")).prismaModule());

const NOW = new Date("2026-11-22T10:00:00Z");
const owner = { role: "OWNER", permissions: null, pinnedAt: null, lastOpenedAt: null, joinedAt: NOW } as const;
const member = { ...owner, role: "MEMBER" } as const;
type Role = { role: "OWNER" | "MANAGER" | "MEMBER"; permissions: unknown };
const manager = (switches: Partial<ManagerPermissions> = {}): Role => ({
  ...owner,
  role: "MANAGER",
  permissions: { ...DEFAULT_MANAGER_PERMISSIONS, ...switches },
});

const col = (id: string, name: string, position: number, isDone = false, createdById = "demo") => ({
  id,
  projectId: "p1",
  name,
  position,
  isDone,
  createdById,
  createdAt: NOW,
  createdBy: { id: createdById, name: createdById },
});
const todo = col("todo", "To do", 1000);
const doing = col("doing", "In progress", 2000);
const done = col("done", "Done", 3000, true);
const samsColumn = col("review", "Review", 2500, false, "sam");
const board = [todo, doing, done];

/** Column and task writes in the order they happened, to check the done flag is cleared before it's set. */
let writeLog: unknown[] = [];

function asRole(role: Role, column = doing, columns = board) {
  prismaMock.column.findUnique.mockResolvedValue(column as never);
  prismaMock.projectMember.findUnique.mockResolvedValue(role as never);
  prismaMock.column.findMany.mockResolvedValue(columns as never);
  prismaMock.column.update.mockImplementation(((args: { where: { id: string }; data: object }) => {
    writeLog.push(args);
    const existing = [...columns, samsColumn].find((c) => c.id === args.where.id);
    return Promise.resolve({ ...existing, ...args.data });
  }) as never);
  prismaMock.task.updateMany.mockImplementation(((args: unknown) => {
    writeLog.push(args);
    return Promise.resolve({ count: 1 });
  }) as never);
  prismaMock.task.count.mockResolvedValue(0);
  prismaMock.column.create.mockImplementation(((args: { data: { createdById: string } }) =>
    Promise.resolve({ ...col("new", "", 0, false, args.data.createdById), ...args.data })) as never);
}

beforeEach(() => {
  resetPrismaMock();
  writeLog = [];
});

describe("createColumn", () => {
  it("lets the owner add a column whatever the switch says, just before the done column", async () => {
    asRole(owner);

    const created = await createColumn("demo", "p1", { name: "Review" });

    expect(prismaMock.column.create.mock.calls[0][0].data).toEqual({
      projectId: "p1",
      name: "Review",
      position: 2500,
      createdById: "demo",
    });
    expect(created).toMatchObject({ name: "Review", taskCount: 0, createdBy: { id: "demo" } });
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      actorId: "demo",
      action: "column.created",
    });
  });

  it("refuses members (403), whatever they added before", async () => {
    asRole(member);

    await expect(createColumn("sam", "p1", { name: "Mine" })).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
      message: "Only the owner or a manager can change the team columns.",
    });
    expect(prismaMock.column.create).not.toHaveBeenCalled();
  });

  it("lets a manager with manageColumns add, as the creator; refuses one without it", async () => {
    asRole(manager());
    await createColumn("kim", "p1", { name: "QA" });
    expect(prismaMock.column.create.mock.calls[0][0].data).toMatchObject({ createdById: "kim" });

    asRole(manager({ manageColumns: false }));
    await expect(createColumn("kim", "p1", { name: "QA" })).rejects.toMatchObject({ status: 403 });
  });
});

describe("updateColumn", () => {
  it("lets the owner rename any column, with a column.renamed row", async () => {
    asRole(owner, samsColumn);

    const column = await updateColumn("demo", "review", { name: "QA" });

    expect(column.name).toBe("QA");
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "column.renamed",
      meta: { from: "Review", to: "QA" },
    });
  });

  it("refuses a member's rename, even of a column they added before this change", async () => {
    asRole(member, samsColumn);
    await expect(updateColumn("sam", "review", { name: "Sam QA" })).rejects.toMatchObject({ status: 403 });
  });

  it("lets a manager with manageColumns rename any column", async () => {
    asRole(manager(), doing);
    await expect(updateColumn("kim", "doing", { name: "Doing" })).resolves.toMatchObject({ name: "Doing" });
  });

  it("keeps Set as done owner-only, even for a manager with every switch", async () => {
    asRole(manager(ALL_ON), samsColumn);
    await expect(updateColumn("kim", "review", { isDone: true })).rejects.toMatchObject({
      status: 403,
      code: "OWNER_ONLY",
    });
  });

  it("answers 404 to a non-member", async () => {
    asRole(member);
    prismaMock.projectMember.findUnique.mockResolvedValue(null);
    await expect(updateColumn("stranger", "doing", { name: "X" })).rejects.toMatchObject({
      status: 404,
      code: "COLUMN_NOT_FOUND",
    });
  });

  it("switches the done column: clears the old flag first, uncompletes its tasks, completes the new one's", async () => {
    asRole(owner);
    prismaMock.column.findFirst.mockResolvedValue({ id: "done", name: "Done" } as never);

    const column = await updateColumn("demo", "doing", { isDone: true }, NOW);

    expect(column.isDone).toBe(true);
    expect(writeLog).toEqual([
      expect.objectContaining({ where: { id: "done" }, data: { isDone: false } }),
      { where: { columnId: "done" }, data: { completedAt: null } },
      expect.objectContaining({ where: { id: "doing" }, data: { isDone: true } }),
      { where: { columnId: "doing", completedAt: null }, data: { completedAt: NOW } },
    ]);
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "column.done_set",
      meta: { name: "In progress", previous: "Done" },
    });
  });
});

describe("moveColumn (team order)", () => {
  it("is for the owner and managers with manageColumns: 403 for members and other managers", async () => {
    asRole(member);
    await expect(moveColumn("sam", "doing", { beforeColumnId: "todo" })).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
    asRole(manager({ manageColumns: false }));
    await expect(moveColumn("kim", "doing", { beforeColumnId: "todo" })).rejects.toMatchObject({ status: 403 });
    asRole(manager());
    await expect(moveColumn("kim", "doing", { beforeColumnId: "todo" })).resolves.toBeDefined();
  });

  it("a manager with deleteColumns deletes a column but never the done column (owner's call)", async () => {
    asRole(manager({ deleteColumns: true }), done);
    await expect(deleteColumn("kim", "done", { moveTasksTo: "todo", newDoneColumnId: null })).rejects.toMatchObject({
      status: 403,
      code: "OWNER_ONLY",
    });
    asRole(manager({ deleteColumns: false }), doing);
    await expect(deleteColumn("kim", "doing", { moveTasksTo: "todo" })).rejects.toMatchObject({ status: 403 });
  });

  it("goes first, between two, or last, from the neighbours' current positions", async () => {
    asRole(owner, done);
    await moveColumn("demo", "done", { beforeColumnId: "todo" });
    expect(writeLog.at(-1)).toMatchObject({ where: { id: "done" }, data: { position: 0 } });

    asRole(owner, done);
    await moveColumn("demo", "done", { afterColumnId: "todo", beforeColumnId: "doing" });
    expect(writeLog.at(-1)).toMatchObject({ data: { position: 1500 } });

    asRole(owner, todo);
    await moveColumn("demo", "todo", { afterColumnId: "done" });
    expect(writeLog.at(-1)).toMatchObject({ data: { position: 4000 } });
    expect(prismaMock.activity.create.mock.calls.at(-1)?.[0].data).toMatchObject({ action: "column.moved" });
  });

  it("re-spaces all the project's columns when the gap is too small", async () => {
    const extra = col("x", "X", 9000);
    asRole(owner, extra, [todo, { ...doing, position: 1000.0001 }, done, extra]);

    await moveColumn("demo", "x", { afterColumnId: "todo", beforeColumnId: "doing" });

    expect(writeLog.map((write) => (write as { data: { position: number } }).data.position)).toEqual([
      1000, 2000, 3000, 1500,
    ]);
  });

  it("refuses neighbours that aren't next to each other", async () => {
    asRole(owner, done);
    await expect(moveColumn("demo", "done", { afterColumnId: "todo", beforeColumnId: "zzz" })).rejects.toMatchObject({
      code: "INVALID_POSITION",
    });
  });
});

describe("deleteColumn", () => {
  it("is owner-only, even for a member's own column", async () => {
    asRole(member, samsColumn);
    await expect(deleteColumn("sam", "review", { moveTasksTo: "todo" })).rejects.toMatchObject({ status: 403 });
  });

  it("never deletes the last column", async () => {
    asRole(owner, todo, [todo]);

    await expect(deleteColumn("demo", "todo", { moveTasksTo: "x" })).rejects.toMatchObject({
      status: 400,
      code: "LAST_COLUMN",
    });
    expect(prismaMock.column.delete).not.toHaveBeenCalled();
  });

  it("moves the tasks to the bottom of the chosen column, in order, then deletes", async () => {
    asRole(owner);
    prismaMock.task.findMany.mockResolvedValue([
      { id: "a", completedAt: null },
      { id: "b", completedAt: null },
    ] as never);
    prismaMock.task.findFirst.mockResolvedValue({ position: 5000 } as never);

    expect(await deleteColumn("demo", "doing", { moveTasksTo: "todo" }, NOW)).toEqual({ id: "doing" });

    expect(prismaMock.task.update.mock.calls.map(([args]) => [args.where.id, args.data])).toEqual([
      ["a", { columnId: "todo", position: 6000, completedAt: null }],
      ["b", { columnId: "todo", position: 7000, completedAt: null }],
    ]);
    expect(prismaMock.column.delete).toHaveBeenCalledWith({ where: { id: "doing" } });
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "column.deleted",
      meta: { name: "In progress", movedTo: "To do", taskCount: 2 },
    });
  });

  it("deletes the column with its tasks only when the exact name is typed", async () => {
    asRole(owner);
    await expect(deleteColumn("demo", "doing", { confirmName: "in progress" })).rejects.toMatchObject({
      status: 400,
      code: "NAME_MISMATCH",
    });
    expect(prismaMock.column.delete).not.toHaveBeenCalled();

    prismaMock.task.count.mockResolvedValue(3);
    await deleteColumn("demo", "doing", { confirmName: "In progress" });
    expect(prismaMock.task.update).not.toHaveBeenCalled();
    expect(prismaMock.column.delete).toHaveBeenCalledWith({ where: { id: "doing" } });
  });

  it("a manager with deleteColumns can't delete the done column, even with a choice (403)", async () => {
    asRole(manager({ deleteColumns: true }), done);

    await expect(deleteColumn("kim", "done", { moveTasksTo: "todo", newDoneColumnId: "todo" })).rejects.toMatchObject({
      status: 403,
      code: "OWNER_ONLY",
      message: "Only the owner can delete the done column.",
    });
    expect(prismaMock.column.delete).not.toHaveBeenCalled();
  });

  it("refuses to delete the done column without a choice of the next one (400), and never picks one", async () => {
    asRole(owner, done);

    await expect(deleteColumn("demo", "done", { moveTasksTo: "todo" }, NOW)).rejects.toMatchObject({
      status: 400,
      code: "DONE_COLUMN_CHOICE_REQUIRED",
      fields: { newDoneColumnId: expect.any(String) },
    });
    await expect(deleteColumn("demo", "done", { confirmName: "Done" }, NOW)).rejects.toMatchObject({ status: 400 });
    expect(prismaMock.column.delete).not.toHaveBeenCalled();
    expect(prismaMock.column.update).not.toHaveBeenCalled();
  });

  it("refuses a choice that isn't another column on the board", async () => {
    asRole(owner, done);

    await expect(
      deleteColumn("demo", "done", { confirmName: "Done", newDoneColumnId: "done" }, NOW)
    ).rejects.toMatchObject({ status: 400, code: "COLUMN_NOT_FOUND" });
  });

  it("No done column: deletes it and leaves the project with none, completing nothing", async () => {
    asRole(owner, done);
    prismaMock.task.findMany.mockResolvedValue([{ id: "a", completedAt: new Date("2026-11-20T00:00:00Z") }] as never);
    prismaMock.task.findFirst.mockResolvedValue(null);

    await deleteColumn("demo", "done", { moveTasksTo: "todo", newDoneColumnId: null }, NOW);

    // The moved task is open again in a column that isn't done.
    expect(prismaMock.task.update.mock.calls[0][0].data).toEqual({
      columnId: "todo",
      position: 1000,
      completedAt: null,
    });
    expect(prismaMock.column.update).not.toHaveBeenCalled();
    expect(prismaMock.task.updateMany).not.toHaveBeenCalled();
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({ meta: { name: "Done", newDone: null } });
  });

  it("a chosen column becomes done, and its open tasks are completed as of now (as Set as done does)", async () => {
    asRole(owner, done);
    prismaMock.column.findFirst.mockResolvedValue(null); // the old done column is already gone

    await deleteColumn("demo", "done", { confirmName: "Done", newDoneColumnId: "doing" }, NOW);

    expect(prismaMock.column.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "doing" }, data: { isDone: true } })
    );
    expect(prismaMock.task.updateMany).toHaveBeenCalledWith({
      where: { columnId: "doing", completedAt: null },
      data: { completedAt: NOW },
    });
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({ meta: { newDone: "In progress" } });
  });

  it("moving the done column's tasks into the chosen new done column keeps them completed", async () => {
    const completedAt = new Date("2026-11-20T00:00:00Z");
    asRole(owner, done);
    prismaMock.task.findMany.mockResolvedValue([{ id: "a", completedAt }] as never);
    prismaMock.task.findFirst.mockResolvedValue(null);
    prismaMock.column.findFirst.mockResolvedValue(null);

    await deleteColumn("demo", "done", { moveTasksTo: "todo", newDoneColumnId: "todo" }, NOW);

    expect(prismaMock.task.update.mock.calls[0][0].data).toEqual({ columnId: "todo", position: 1000, completedAt });
  });

  it("ignores newDoneColumnId when the column isn't the done column", async () => {
    asRole(owner);
    prismaMock.task.findMany.mockResolvedValue([] as never);

    await deleteColumn("demo", "doing", { moveTasksTo: "todo", newDoneColumnId: "todo" }, NOW);

    expect(prismaMock.column.update).not.toHaveBeenCalled();
  });
});
