// Checks on "Add tasks in bulk" cards before saving: duplicates (warnings), problems that would
// make the server refuse the batch (blocking), and the success toast's wording. Pure.
import { BULK_TASKS_MAX, TASK_DESCRIPTION_MAX, TASK_TITLE_MAX } from "@/models/validations/boardValidation";
import { looseKey } from "./bulkTaskValues";

type CheckCard = { key: string; title: string; description: string };
type BoardTaskLike = { title: string; columnId: string };
type ColumnLike = { id: string; name: string };

/**
 * Amber duplicate notes by card key: a title already on the board, or one pasted twice (the later
 * card points at the earlier one). Case and extra spaces are ignored; empty titles are skipped.
 */
export function duplicateWarnings(
  cards: readonly CheckCard[],
  boardTasks: readonly BoardTaskLike[],
  columns: readonly ColumnLike[]
): Map<string, string> {
  const onBoard = new Map<string, BoardTaskLike>();
  for (const task of boardTasks) {
    const key = looseKey(task.title);
    if (!onBoard.has(key)) onBoard.set(key, task);
  }
  const firstPasted = new Map<string, number>();
  const warnings = new Map<string, string>();

  cards.forEach((card, index) => {
    const key = looseKey(card.title);
    if (key === "") return;
    const existing = onBoard.get(key);
    const earlier = firstPasted.get(key);
    if (existing) {
      const column = columns.find((c) => c.id === existing.columnId)?.name;
      warnings.set(card.key, column ? `Already on the board, in ${column}` : "Already on the board");
    } else if (earlier !== undefined) {
      warnings.set(card.key, `Same title as card ${earlier + 1}`);
    }
    if (earlier === undefined) firstPasted.set(key, index);
  });
  return warnings;
}

export type BlockingProblem = { key: string | null; field: "title" | "description" | null; message: string };

/** The first thing that stops "Create N tasks", with the fix in its words; null when none. */
export function firstProblem(cards: readonly CheckCard[]): BlockingProblem | null {
  if (cards.length === 0)
    return { key: null, field: null, message: "Nothing to create. Go back and paste some tasks." };
  if (cards.length > BULK_TASKS_MAX) {
    const extra = cards.length - BULK_TASKS_MAX;
    return {
      key: null,
      field: null,
      message: `You can add ${BULK_TASKS_MAX} tasks at a time. Remove ${extra} ${extra === 1 ? "card" : "cards"} to continue.`,
    };
  }
  for (const [index, card] of cards.entries()) {
    const n = index + 1;
    const title = card.title.trim();
    if (title === "") {
      return { key: card.key, field: "title", message: `Card ${n} has no title. Fill it in or remove the card.` };
    }
    if (title.length > TASK_TITLE_MAX) {
      return {
        key: card.key,
        field: "title",
        message: `Card ${n}'s title is ${title.length} characters. Shorten it to ${TASK_TITLE_MAX} or fewer.`,
      };
    }
    if (card.description.length > TASK_DESCRIPTION_MAX) {
      return {
        key: card.key,
        field: "description",
        message: `Card ${n}'s description is too long. Shorten it to ${TASK_DESCRIPTION_MAX} characters or fewer.`,
      };
    }
  }
  return null;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** "12 tasks added: 8 in To do, 4 in In progress", or "3 tasks added to To do". Board column order. */
export function bulkSuccessMessage(created: readonly { columnId: string }[], columns: readonly ColumnLike[]): string {
  const counts = columns
    .map((column) => ({ name: column.name, count: created.filter((task) => task.columnId === column.id).length }))
    .filter((entry) => entry.count > 0);
  const head = `${plural(created.length, "task")} added`;
  if (counts.length === 1) return `${head} to ${counts[0].name}`;
  return `${head}: ${counts.map((entry) => `${entry.count} in ${entry.name}`).join(", ")}`;
}
