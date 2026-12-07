// "Add tasks in bulk" (docs/plan/04-api.md, "Tasks"): the owner, and managers who may create and
// assign, add up to 50 tasks at once, all or nothing. Checks run first on the plain client; the
// transaction then only reads each column's top once and writes the tasks and one Activity row.
// Nobody's personal card order is touched: a task missing from a saved order shows at its team
// position, which for new tasks is the top (see orderCards).
import type { BoardTask, BulkCreateTasksResponse } from "@/models/responses/boardResponses";
import type { BulkTaskInput } from "@/models/validations/boardValidation";
import { ApiError } from "@/server/lib/errors";
import { prisma } from "@/server/lib/prisma";
import { positionOrder } from "@/server/lib/positionOrder";
import { transaction } from "@/server/lib/transaction";
import { assertCan, permissionContext, requireMember, type Db } from "@/server/projects/projectAccess";
import { ActivityAction } from "@/utilities/enums/activityActions";
import { positionBetween } from "@/utilities/helpers/position";
import { dayToDate, notDeleted, taskSelect, toBoardTask } from "./taskShape";

type BulkColumn = { id: string; name: string; isDone: boolean };

/** Distinct values in first-seen order. */
const distinct = (values: string[]) => [...new Set(values)];

/** Every column is on this board, or 400 pointing at the first task that names a wrong one. */
async function requireColumns(db: Db, projectId: string, tasks: BulkTaskInput[]) {
  const ids = distinct(tasks.map((task) => task.columnId));
  const rows = await db.column.findMany({
    where: { projectId, id: { in: ids } },
    select: { id: true, name: true, isDone: true },
  });
  const byId = new Map<string, BulkColumn>(rows.map((column) => [column.id, column]));
  const bad = tasks.findIndex((task) => !byId.has(task.columnId));
  if (bad !== -1) {
    throw new ApiError(400, "COLUMN_NOT_FOUND", `Task ${bad + 1}: that column isn't on this board.`, {
      [`tasks.${bad}.columnId`]: "Pick a column on this board",
    });
  }
  return byId;
}

/** Every assignee is a member, or 400 pointing at the first task with someone else. */
async function requireAssignees(db: Db, projectId: string, tasks: BulkTaskInput[]) {
  const ids = distinct(tasks.flatMap((task) => (task.assigneeId ? [task.assigneeId] : [])));
  if (ids.length === 0) return;
  const rows = await db.projectMember.findMany({
    where: { projectId, userId: { in: ids } },
    select: { userId: true },
  });
  const members = new Set(rows.map((row) => row.userId));
  const bad = tasks.findIndex((task) => task.assigneeId && !members.has(task.assigneeId));
  if (bad !== -1) {
    throw new ApiError(400, "ASSIGNEE_NOT_MEMBER", `Task ${bad + 1}: only project members can be assigned.`, {
      [`tasks.${bad}.assigneeId`]: "Pick someone on this project",
    });
  }
}

/**
 * Creates every task or none. They go on top of their column, in the order sent: the first task
 * sent for a column ends up first in it. Like a
 * single create by the owner or a manager: already seen by the owner, not taken from the pool,
 * completed now when added straight into the done column.
 */
export async function bulkCreateTasks(
  userId: string,
  projectId: string,
  tasks: BulkTaskInput[],
  now = new Date()
): Promise<BulkCreateTasksResponse> {
  const membership = await requireMember(prisma, userId, projectId);
  assertCan("task.bulkCreate", permissionContext(userId, membership));
  const columns = await requireColumns(prisma, projectId, tasks);
  // Accepted: a member could leave between this check and the save, as with a single create.
  await requireAssignees(prisma, projectId, tasks);

  return transaction(async (tx) => {
    // Read each chosen column's top once.
    const nextAbove = new Map<string, number | null>();
    for (const columnId of distinct(tasks.map((task) => task.columnId))) {
      const first = await tx.task.findFirst({
        where: { columnId, ...notDeleted },
        orderBy: positionOrder("asc"),
        select: { position: true },
      });
      nextAbove.set(columnId, first?.position ?? null);
    }
    // Hand out positions from the last task sent to the first, each above the one before, so the
    // batch sits on top in the order sent.
    const positions: number[] = [];
    for (let index = tasks.length - 1; index >= 0; index--) {
      const columnId = tasks[index].columnId;
      positions[index] = positionBetween(null, nextAbove.get(columnId) ?? null);
      nextAbove.set(columnId, positions[index]);
    }

    const data = tasks.map((task, index) => {
      const column = columns.get(task.columnId) as BulkColumn;
      return {
        projectId,
        columnId: column.id,
        title: task.title,
        description: task.description?.trim() || null,
        priority: task.priority ?? "MEDIUM",
        dueDate: task.dueDate ? dayToDate(task.dueDate) : null,
        assigneeId: task.assigneeId ?? null,
        position: positions[index],
        createdById: userId,
        takenFromPoolAt: null,
        seenByOwnerAt: now,
        // Bulk adding is for the owner and managers: the rest of the team sees "New".
        newForMembers: true,
        completedAt: column.isDone ? now : null,
      };
    });

    const created = await tx.task.createManyAndReturn({ data, select: taskSelect });

    const perColumn = distinct(data.map((row) => row.columnId)).map((columnId) => ({
      column: (columns.get(columnId) as BulkColumn).name,
      count: data.filter((row) => row.columnId === columnId).length,
    }));
    await tx.activity.create({
      data: {
        projectId,
        actorId: userId,
        action: ActivityAction.TaskBulkCreated,
        meta: { count: data.length, perColumn },
      },
    });

    // Return them in the order sent (column + position is unique within this batch).
    const key = (columnId: string, position: number) => `${columnId}:${position}`;
    const byKey = new Map(created.map((task) => [key(task.columnId, task.position), task]));
    const ordered: BoardTask[] = data.map((row) => {
      const task = byKey.get(key(row.columnId, row.position));
      if (!task) throw new Error("A created task was not returned");
      return toBoardTask(task);
    });
    return { tasks: ordered };
  });
}
