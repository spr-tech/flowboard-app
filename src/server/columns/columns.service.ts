// Columns (docs/plan/04-api.md, "Columns"). Every write runs in one transaction with its Activity
// row. A project has at most one done column (none only when the owner deleted it and chose "No
// done column"), and tasks are completed exactly while they sit in it (docs/plan/03-data-model.md),
// so every change here keeps both true.
//
// Who may do what (docs/plan/01-product-and-flows.md, "Permissions"), decided by can():
// - The owner can always add, rename, move (team order), set done and delete.
// - Managers add, rename and move with manageColumns, and delete with deleteColumns.
// - Choosing the done column, and deleting it, stay the owner's. Members can't change team columns (403); they
//   keep their own column order instead (columnOrder.service.ts).
import type { Prisma } from "@/lib/generated/prisma";
import type { BoardColumn, DeletedResponse } from "@/models/responses/boardResponses";
import { ApiError } from "@/server/lib/errors";
import { positionOrder } from "@/server/lib/positionOrder";
import { transaction } from "@/server/lib/transaction";
import { assertCan, permissionContext, requireMember, type Db, type Membership } from "@/server/projects/projectAccess";
import type { PermissionAction } from "@/utilities/helpers/permissions";
import { notDeleted } from "@/server/tasks/taskShape";
import { ActivityAction } from "@/utilities/enums/activityActions";
import { aboveIndexFor, placeAt, positionBetween } from "@/utilities/helpers/position";

const columnSelect = {
  id: true,
  projectId: true,
  name: true,
  position: true,
  isDone: true,
  createdById: true,
  createdAt: true,
  createdBy: { select: { id: true, name: true } },
} as const;
type ColumnRow = Prisma.ColumnGetPayload<{ select: typeof columnSelect }>;

const columnNotFound = () => new ApiError(404, "COLUMN_NOT_FOUND", "We couldn't find that column.");

/** The column and my membership: 404 when it doesn't exist or I'm not a member. */
async function requireColumnAccess(db: Db, userId: string, columnId: string) {
  const column = await db.column.findUnique({ where: { id: columnId }, select: columnSelect });
  if (!column) throw columnNotFound();
  let membership: Membership;
  try {
    membership = await requireMember(db, userId, column.projectId);
  } catch {
    throw columnNotFound();
  }
  const check = (action: PermissionAction) => assertCan(action, permissionContext(userId, membership));
  return { column, check };
}

async function toBoardColumn(db: Db, column: ColumnRow): Promise<BoardColumn> {
  const taskCount = await db.task.count({ where: { columnId: column.id, ...notDeleted } });
  return {
    id: column.id,
    name: column.name,
    position: column.position,
    isDone: column.isDone,
    taskCount,
    createdBy: column.createdBy,
    createdAt: column.createdAt.toISOString(),
  };
}

const logActivity = (db: Db, projectId: string, actorId: string, action: string, meta: Prisma.InputJsonObject) =>
  db.activity.create({ data: { projectId, actorId, action, meta } });

/** The project's columns in the team order (left to right). */
const columnsOf = (db: Db, projectId: string) =>
  db.column.findMany({ where: { projectId }, orderBy: positionOrder(), select: columnSelect });

/** Writes fresh positions for the whole team order, when a gap got too small to split. */
const writePositions = (db: Db, columns: { id: string }[], positions: number[]) =>
  Promise.all(
    columns.map((column, index) =>
      db.column.update({ where: { id: column.id }, data: { position: positions[index] }, select: { id: true } })
    )
  );

/**
 * Makes `columnId` the done column: the old one stops being done and its tasks are no longer
 * completed; the new one's tasks are completed as of `now`. The old flag is cleared first,
 * because the partial unique index allows only one done column at any moment.
 */
async function switchDoneColumn(db: Db, projectId: string, columnId: string, now: Date) {
  const previous = await db.column.findFirst({ where: { projectId, isDone: true }, select: { id: true, name: true } });
  if (previous?.id === columnId) return previous;
  if (previous) {
    await db.column.update({ where: { id: previous.id }, data: { isDone: false }, select: { id: true } });
    await db.task.updateMany({ where: { columnId: previous.id }, data: { completedAt: null } });
  }
  await db.column.update({ where: { id: columnId }, data: { isDone: true }, select: { id: true } });
  await db.task.updateMany({ where: { columnId, completedAt: null }, data: { completedAt: now } });
  return previous;
}

/** New columns go just before the done column in the team order. */
export async function createColumn(userId: string, projectId: string, input: { name: string }): Promise<BoardColumn> {
  return transaction(async (tx) => {
    const membership = await requireMember(tx, userId, projectId);
    assertCan("column.add", permissionContext(userId, membership));

    const columns = await columnsOf(tx, projectId);
    const doneIndex = columns.findIndex((column) => column.isDone);
    const aboveIndex = (doneIndex < 0 ? columns.length : doneIndex) - 1;
    const { position, respaced } = placeAt(
      columns.map((column) => column.position),
      aboveIndex
    );
    if (respaced) await writePositions(tx, columns, respaced);

    const created = await tx.column.create({
      data: { projectId, name: input.name, position, createdById: userId },
      select: columnSelect,
    });
    await logActivity(tx, projectId, userId, ActivityAction.ColumnCreated, { name: created.name });
    return { ...(await toBoardColumn(tx, created)), taskCount: 0 };
  });
}

/** The column the owner chose to become the done column (null: none), or 400 when missing or not on the board. */
function requireDoneChoice(remaining: ColumnRow[], choice: string | null | undefined) {
  if (choice === undefined) {
    throw new ApiError(400, "DONE_COLUMN_CHOICE_REQUIRED", "Choose which column becomes the done column.", {
      newDoneColumnId: "Choose a column, or No done column",
    });
  }
  if (choice === null) return null;
  const chosen = remaining.find((other) => other.id === choice);
  if (!chosen) {
    throw new ApiError(400, "COLUMN_NOT_FOUND", "Pick another column on this board.", {
      newDoneColumnId: "Pick another column on this board",
    });
  }
  return chosen;
}

export type ColumnChanges = { name?: string; isDone?: true };

/** Rename (the owner, managers with manageColumns) and/or become the done column (owner only). */
export async function updateColumn(
  userId: string,
  columnId: string,
  changes: ColumnChanges,
  now = new Date()
): Promise<BoardColumn> {
  return transaction(async (tx) => {
    const access = await requireColumnAccess(tx, userId, columnId);
    let { column } = access;
    const { projectId } = column;
    if (changes.isDone) access.check("column.setDone");
    if (changes.name !== undefined) access.check("column.rename");

    if (changes.name !== undefined && changes.name !== column.name) {
      const from = column.name;
      column = await tx.column.update({ where: { id: columnId }, data: { name: changes.name }, select: columnSelect });
      await logActivity(tx, projectId, userId, ActivityAction.ColumnRenamed, { from, to: column.name });
    }

    if (changes.isDone && !column.isDone) {
      const previous = await switchDoneColumn(tx, projectId, columnId, now);
      column = { ...column, isDone: true };
      await logActivity(tx, projectId, userId, ActivityAction.ColumnDoneSet, {
        name: column.name,
        previous: previous?.name ?? null,
      });
    }

    return toBoardColumn(tx, column);
  });
}

export type MoveColumnInput = { afterColumnId?: string; beforeColumnId?: string };

/**
 * The owner (or a manager with manageColumns) moves a column in the team order: the midpoint of its new neighbours' current
 * positions, re-spacing all of the project's columns first when the gap is too small.
 */
export async function moveColumn(userId: string, columnId: string, input: MoveColumnInput): Promise<BoardColumn> {
  return transaction(async (tx) => {
    const { column, check } = await requireColumnAccess(tx, userId, columnId);
    check("column.reorderTeam");

    const others = (await columnsOf(tx, column.projectId)).filter((other) => other.id !== columnId);
    const aboveIndex = aboveIndexFor(
      others.map((other) => other.id),
      input.afterColumnId,
      input.beforeColumnId
    );
    if (aboveIndex === null) {
      throw new ApiError(
        400,
        "INVALID_POSITION",
        "The board changed while you were moving that column. Refresh and try again."
      );
    }
    const { position, respaced } = placeAt(
      others.map((other) => other.position),
      aboveIndex
    );
    if (respaced) await writePositions(tx, others, respaced);

    const moved = await tx.column.update({ where: { id: columnId }, data: { position }, select: columnSelect });
    await logActivity(tx, column.projectId, userId, ActivityAction.ColumnMoved, { name: moved.name });
    return toBoardColumn(tx, moved);
  });
}

/** newDoneColumnId: required when deleting the done column (null = no done column). */
export type DeleteColumnInput = ({ moveTasksTo: string } | { confirmName: string }) & {
  newDoneColumnId?: string | null;
};

/**
 * The owner, or a manager with deleteColumns. Deletes a column, never the last one. Either its
 * tasks move to the bottom of another column (keeping their order), or, confirmed by the column's
 * exact name, they're deleted with it. Personal orders that still list it simply ignore it.
 *
 * The done column: only the owner may delete it, and must say which column becomes the done
 * column, or null for none. The server never picks one itself: it used to hand the flag to the
 * target or last column, which silently completed that column's open tasks. A chosen column's
 * tasks are completed as of now, the same way as "Set as done column" (switchDoneColumn).
 */
export async function deleteColumn(
  userId: string,
  columnId: string,
  input: DeleteColumnInput,
  now = new Date()
): Promise<DeletedResponse> {
  return transaction(async (tx) => {
    const { column, check } = await requireColumnAccess(tx, userId, columnId);
    check("column.delete");
    if (column.isDone) check("column.deleteDone");
    const { projectId } = column;
    const remaining = (await columnsOf(tx, projectId)).filter((other) => other.id !== columnId);
    if (remaining.length === 0) {
      throw new ApiError(400, "LAST_COLUMN", "A board needs at least one column.");
    }
    const nextDone = column.isDone ? requireDoneChoice(remaining, input.newDoneColumnId) : null;
    let meta: Prisma.InputJsonObject;

    if ("moveTasksTo" in input) {
      const target = remaining.find((other) => other.id === input.moveTasksTo);
      if (!target) {
        throw new ApiError(400, "COLUMN_NOT_FOUND", "Pick another column on this board.", {
          moveTasksTo: "Pick another column on this board",
        });
      }
      const tasks = await tx.task.findMany({
        where: { columnId, ...notDeleted },
        orderBy: positionOrder(),
        select: { id: true, completedAt: true },
      });
      const last = await tx.task.findFirst({
        where: { columnId: target.id, ...notDeleted },
        orderBy: positionOrder("desc"),
        select: { position: true },
      });
      // Done afterwards if the target is the done column, or is chosen to become it.
      const willBeDone = target.isDone || nextDone?.id === target.id;
      let position = last?.position ?? 0;
      for (const task of tasks) {
        position = positionBetween(position, null);
        await tx.task.update({
          where: { id: task.id },
          data: { columnId: target.id, position, completedAt: willBeDone ? (task.completedAt ?? now) : null },
          select: { id: true },
        });
      }
      meta = { name: column.name, movedTo: target.name, taskCount: tasks.length };
    } else {
      if (input.confirmName !== column.name) {
        throw new ApiError(400, "NAME_MISMATCH", "The name doesn't match.", {
          confirmName: "Type the column name exactly as it's shown",
        });
      }
      const taskCount = await tx.task.count({ where: { columnId, ...notDeleted } });
      meta = { name: column.name, deletedTaskCount: taskCount };
    }

    // Deleting first also clears its done flag, so the unique index allows the new one.
    await tx.column.delete({ where: { id: columnId } });
    if (nextDone) await switchDoneColumn(tx, projectId, nextDone.id, now);
    if (column.isDone) meta = { ...meta, newDone: nextDone?.name ?? null };
    await logActivity(tx, projectId, userId, ActivityAction.ColumnDeleted, meta);
    return { id: columnId };
  });
}
