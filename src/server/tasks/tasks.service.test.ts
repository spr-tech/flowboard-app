// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prismaMock, resetPrismaMock } from "@/test/prismaMock";
import { RESTORE_GRACE_MS, UNDO_WINDOW_MS } from "@/utilities/constants/taskDelete";
import { createTask, deleteTask, restoreTask, updateTask } from "./tasks.service";

vi.mock("@/server/lib/prisma", async () => (await import("@/test/prismaMock")).prismaModule());

const NOW = new Date("2026-11-22T10:00:00Z");
const owner = { role: "OWNER", permissions: null, pinnedAt: null, lastOpenedAt: null, joinedAt: NOW } as const;

function taskRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "t1",
    projectId: "p1",
    columnId: "todo",
    title: "Fix login",
    description: null,
    priority: "MEDIUM",
    position: 1000,
    dueDate: null,
    completedAt: null,
    createdAt: NOW,
    assignee: null,
    createdById: "u1",
    takenFromPoolAt: null,
    seenByOwnerAt: NOW,
    ...overrides,
  };
}

const columns = {
  todo: { id: "todo", name: "To do", isDone: false },
  doing: { id: "doing", name: "In progress", isDone: false },
  done: { id: "done", name: "Done", isDone: true },
} as const;

/** The task exists, I'm a member, and the given column is on the board. */
function givenTask(task = taskRow(), target: keyof typeof columns = "doing") {
  prismaMock.task.findUnique.mockResolvedValue(task as never);
  prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);
  prismaMock.column.findFirst.mockResolvedValue(columns[target] as never);
  prismaMock.column.findUnique.mockResolvedValue({ name: "To do" } as never);
  prismaMock.task.update.mockImplementation(((args: { data: Record<string, unknown> }) =>
    Promise.resolve({ ...task, ...args.data })) as never);
}

beforeEach(() => resetPrismaMock());

describe("createTask", () => {
  it("adds the task at the top, MEDIUM and unassigned by default, with a task.created row", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);
    prismaMock.column.findFirst.mockResolvedValue(columns.todo as never);
    // The column's first task.
    prismaMock.task.findFirst.mockResolvedValue({ position: 4000 } as never);
    prismaMock.task.create.mockResolvedValue(taskRow({ position: 3000 }) as never);

    const task = await createTask("u1", "p1", { title: "Fix login", columnId: "todo" }, NOW);

    expect(prismaMock.task.create.mock.calls[0][0].data).toEqual({
      projectId: "p1",
      columnId: "todo",
      title: "Fix login",
      description: null,
      dueDate: null,
      assigneeId: null,
      position: 3000,
      createdById: "u1",
      completedAt: null,
      seenByOwnerAt: NOW,
      newForMembers: true,
    });
    expect(prismaMock.task.findFirst.mock.calls[0][0]?.orderBy).toEqual([
      { position: "asc" },
      { createdAt: "asc" },
      { id: "asc" },
    ]);
    expect(task).toMatchObject({ priority: "MEDIUM", assignee: null, position: 3000 });
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "task.created",
      meta: { title: "Fix login", column: "To do" },
    });
  });

  it("completes a task added straight into the done column", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);
    prismaMock.column.findFirst.mockResolvedValue(columns.done as never);
    prismaMock.task.findFirst.mockResolvedValue(null);
    prismaMock.task.create.mockResolvedValue(taskRow() as never);

    await createTask("u1", "p1", { title: "Ship", columnId: "done" }, NOW);

    expect(prismaMock.task.create.mock.calls[0][0].data).toMatchObject({ position: 1000, completedAt: NOW });
  });
});

describe("updateTask", () => {
  it("writes only the fields that changed, with the field names in a task.updated row", async () => {
    givenTask();

    await updateTask("u1", "t1", { title: "Fix login", priority: "HIGH", dueDate: "2026-11-30", description: "  " });

    expect(prismaMock.task.update.mock.calls[0][0].data).toEqual({
      priority: "HIGH",
      dueDate: new Date("2026-11-30T00:00:00.000Z"),
    });
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "task.updated",
      meta: { title: "Fix login", fields: ["priority", "dueDate"] },
    });
  });

  it("writes nothing when nothing changed", async () => {
    givenTask();

    const task = await updateTask("u1", "t1", { title: "Fix login", description: null });

    expect(task.title).toBe("Fix login");
    expect(prismaMock.task.update).not.toHaveBeenCalled();
    expect(prismaMock.activity.create).not.toHaveBeenCalled();
  });

  it("records the new assignee's name, so the feed can say who it was assigned to", async () => {
    givenTask();
    prismaMock.task.update.mockResolvedValue({
      ...taskRow(),
      assignee: { id: "sam", name: "Sam", image: null },
    } as never);

    await updateTask("u1", "t1", { assigneeId: "sam" });

    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "task.updated",
      meta: { fields: ["assigneeId"], assignee: { id: "sam", name: "Sam" } },
    });
  });

  it("only assigns project members", async () => {
    givenTask();
    prismaMock.projectMember.findUnique.mockResolvedValueOnce(owner as never).mockResolvedValueOnce(null);

    await expect(updateTask("u1", "t1", { assigneeId: "outsider" })).rejects.toMatchObject({
      status: 400,
      code: "ASSIGNEE_NOT_MEMBER",
      fields: { assigneeId: "Pick someone on this project" },
    });
  });
});

describe("deleteTask", () => {
  it("only hides the task (deletedAt, deletedById) and records task.deleted with the title", async () => {
    givenTask();

    expect(await deleteTask("u1", "t1", NOW)).toEqual({ id: "t1" });
    expect(prismaMock.task.update.mock.calls[0][0]).toMatchObject({
      where: { id: "t1" },
      data: { deletedAt: NOW, deletedById: "u1" },
    });
    expect(prismaMock.task.delete).not.toHaveBeenCalled();
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "task.deleted",
      meta: { title: "Fix login" },
    });
  });

  it("treats an already deleted task as not found", async () => {
    givenTask(taskRow({ deletedAt: NOW }));

    await expect(deleteTask("u1", "t1", NOW)).rejects.toMatchObject({ status: 404, code: "TASK_NOT_FOUND" });
    expect(prismaMock.task.update).not.toHaveBeenCalled();
  });

  it("still refuses a member deleting someone else's task", async () => {
    givenTask(taskRow({ createdById: "someone-else" }));
    prismaMock.projectMember.findUnique.mockResolvedValue({ ...owner, role: "MEMBER" } as never);

    await expect(deleteTask("u1", "t1", NOW)).rejects.toMatchObject({ status: 403 });
  });
});

describe("restoreTask", () => {
  const deletedAt = new Date(NOW.getTime() - 3000);
  const inTime = new Date(deletedAt.getTime() + UNDO_WINDOW_MS);

  function givenDeleted(overrides: Record<string, unknown> = {}, role: "OWNER" | "MANAGER" | "MEMBER" = "MEMBER") {
    prismaMock.task.findUnique.mockResolvedValue({
      projectId: "p1",
      deletedAt,
      deletedById: "u1",
      completedAt: null,
      column: { isDone: false },
      ...overrides,
    } as never);
    prismaMock.projectMember.findUnique.mockResolvedValue({ ...owner, role } as never);
    prismaMock.task.update.mockImplementation(((args: { data: Record<string, unknown> }) =>
      Promise.resolve({ ...taskRow(), ...args.data })) as never);
  }

  it("brings the task back in its column and position, and records task.restored", async () => {
    givenDeleted();

    const task = await restoreTask("u1", "t1", inTime);

    expect(task).toMatchObject({ id: "t1", columnId: "todo", position: 1000 });
    expect(prismaMock.task.update.mock.calls[0][0]).toMatchObject({
      where: { id: "t1" },
      data: { deletedAt: null, deletedById: null, completedAt: null },
    });
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "task.restored",
      taskId: "t1",
      meta: { title: "Fix login" },
    });
  });

  it("lets the owner undo someone else's delete", async () => {
    givenDeleted({ deletedById: "someone-else" }, "OWNER");

    await expect(restoreTask("u1", "t1", inTime)).resolves.toMatchObject({ id: "t1" });
  });

  it("refuses another member (403), and changes nothing", async () => {
    givenDeleted({ deletedById: "someone-else" }, "MEMBER");

    await expect(restoreTask("u1", "t1", inTime)).rejects.toMatchObject({ status: 403, code: "TASK_FORBIDDEN" });
    expect(prismaMock.task.update).not.toHaveBeenCalled();
  });

  it("refuses a manager who didn't delete it", async () => {
    givenDeleted({ deletedById: "someone-else" }, "MANAGER");

    await expect(restoreTask("u1", "t1", inTime)).rejects.toMatchObject({ status: 403 });
  });

  it("refuses after the Undo window (409 UNDO_EXPIRED), even the owner", async () => {
    givenDeleted({}, "OWNER");
    const late = new Date(deletedAt.getTime() + UNDO_WINDOW_MS + RESTORE_GRACE_MS + 1);

    await expect(restoreTask("u1", "t1", late)).rejects.toMatchObject({ status: 409, code: "UNDO_EXPIRED" });
    expect(prismaMock.task.update).not.toHaveBeenCalled();
  });

  it("completes the task as of now if its column became the done column meanwhile", async () => {
    givenDeleted({ column: { isDone: true } });

    await restoreTask("u1", "t1", inTime);

    expect(prismaMock.task.update.mock.calls[0][0].data).toMatchObject({ completedAt: inTime });
  });

  it("is 404 for someone outside the project", async () => {
    givenDeleted();
    prismaMock.projectMember.findUnique.mockResolvedValue(null);

    await expect(restoreTask("u1", "t1", inTime)).rejects.toMatchObject({ status: 404, code: "TASK_NOT_FOUND" });
  });

  it("returns a task that isn't deleted as it is, without writing", async () => {
    givenDeleted({ deletedAt: null });
    prismaMock.task.findUniqueOrThrow.mockResolvedValue(taskRow() as never);

    await expect(restoreTask("u1", "t1", inTime)).resolves.toMatchObject({ id: "t1" });
    expect(prismaMock.task.update).not.toHaveBeenCalled();
    expect(prismaMock.activity.create).not.toHaveBeenCalled();
  });
});
