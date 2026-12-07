// The "Add tasks in bulk" draft: what was pasted, the cards made from it, and every edit since.
// One useReducer, so a failed save keeps everything and Back/Check doesn't lose edits.
import { useReducer } from "react";

import type { BulkTaskInput } from "@/models/validations/boardValidation";
import type { BulkParseResult } from "@/utilities/helpers/bulkTaskParse";
import { parseBulkTasks } from "@/utilities/helpers/bulkTaskParse";
import {
  resolveAssignee,
  resolveColumn,
  resolveDueDate,
  resolvePriority,
  type BulkColumn,
  type BulkMember,
  type BulkPriority,
} from "@/utilities/helpers/bulkTaskValues";

export type CardField = "title" | "description" | "priority" | "columnId" | "assigneeId" | "dueDate";

/** One task being checked. Empty strings mean "none" for assignee and due date. */
export type DraftCard = {
  key: string;
  title: string;
  description: string;
  priority: BulkPriority;
  columnId: string;
  assigneeId: string;
  dueDate: string;
  /** Amber notes on values that were guessed, by field. Cleared when that field is edited. */
  warnings: Partial<Record<CardField, string>>;
  /** "3 Apr 2026" when a pasted day-first date could be misread. Cleared when the date is edited. */
  dueDateWrittenOut?: string;
};

/** Why the last save failed: on one card's field, or in general (key null). */
export type SaveError = { key: string | null; field?: CardField; message: string };

export type ParseSummary = Pick<BulkParseResult, "mode" | "columnCount" | "ignoredHeaders" | "total">;

export type BulkDraftState = {
  step: "paste" | "check";
  text: string;
  /** The text the cards were made from; Check with the same text keeps the edits. */
  parsedText: string | null;
  summary: ParseSummary | null;
  cards: DraftCard[];
  saveError: SaveError | null;
  /** The "Discard N pasted tasks?" question is showing. */
  confirmingDiscard: boolean;
};

export type BuildContext = { columns: BulkColumn[]; defaultColumn: BulkColumn; members: BulkMember[] };

export type BulkDraftAction =
  | { type: "textChanged"; text: string }
  | { type: "checked"; context: BuildContext }
  | { type: "backToPaste" }
  | { type: "cardChanged"; key: string; field: CardField; value: string }
  | { type: "cardRemoved"; key: string }
  | { type: "allChanged"; field: "columnId" | "priority" | "assigneeId"; value: string }
  | { type: "saveFailed"; error: SaveError }
  | { type: "discardAsked" }
  | { type: "discardCancelled" }
  | { type: "reset" };

export const initialDraft: BulkDraftState = {
  step: "paste",
  text: "",
  parsedText: null,
  summary: null,
  cards: [],
  saveError: null,
  confirmingDiscard: false,
};

/** Cards from pasted text: every value resolved, guesses flagged. */
export function buildCards(text: string, context: BuildContext): { summary: ParseSummary; cards: DraftCard[] } {
  const parsed = parseBulkTasks(text);
  const cards = parsed.rows.map((row, index): DraftCard => {
    const priority = resolvePriority(row.priority);
    const column = resolveColumn(row.column, context.columns, context.defaultColumn);
    const assignee = resolveAssignee(row.assignee, context.members);
    const due = resolveDueDate(row.dueDate);
    const warnings: DraftCard["warnings"] = {};
    if (priority.warning) warnings.priority = priority.warning;
    if (column.warning) warnings.columnId = column.warning;
    if (assignee.warning) warnings.assigneeId = assignee.warning;
    if (due.warning) warnings.dueDate = due.warning;
    return {
      key: `card-${index}`,
      title: row.title,
      description: row.description,
      priority: priority.value,
      columnId: column.value,
      assigneeId: assignee.value ?? "",
      dueDate: due.value ?? "",
      warnings,
      ...(due.writtenOut ? { dueDateWrittenOut: due.writtenOut } : {}),
    };
  });
  const { mode, columnCount, ignoredHeaders, total } = parsed;
  return { summary: { mode, columnCount, ignoredHeaders, total }, cards };
}

function changeCard(card: DraftCard, field: CardField, value: string): DraftCard {
  const warnings = { ...card.warnings };
  delete warnings[field];
  const next: DraftCard = { ...card, [field]: value, warnings };
  if (field === "dueDate") delete next.dueDateWrittenOut;
  return next;
}

/** A save error goes away once the card (or field) it points at is edited or removed. */
const clearErrorFor = (error: SaveError | null, key: string) => (error && error.key === key ? null : error);

export function bulkDraftReducer(state: BulkDraftState, action: BulkDraftAction): BulkDraftState {
  switch (action.type) {
    case "textChanged":
      return { ...state, text: action.text };
    case "checked": {
      if (state.parsedText === state.text && state.cards.length > 0) return { ...state, step: "check" };
      const { summary, cards } = buildCards(state.text, action.context);
      return { ...state, step: "check", parsedText: state.text, summary, cards, saveError: null };
    }
    case "backToPaste":
      return { ...state, step: "paste" };
    case "cardChanged":
      return {
        ...state,
        cards: state.cards.map((card) =>
          card.key === action.key ? changeCard(card, action.field, action.value) : card
        ),
        saveError: clearErrorFor(state.saveError, action.key),
      };
    case "cardRemoved":
      return {
        ...state,
        cards: state.cards.filter((card) => card.key !== action.key),
        saveError: clearErrorFor(state.saveError, action.key),
      };
    case "allChanged":
      return {
        ...state,
        cards: state.cards.map((card) => changeCard(card, action.field, action.value)),
        saveError: state.saveError?.field === action.field ? null : state.saveError,
      };
    case "saveFailed":
      return { ...state, saveError: action.error };
    case "discardAsked":
      return { ...state, confirmingDiscard: true };
    case "discardCancelled":
      return { ...state, confirmingDiscard: false };
    case "reset":
      return initialDraft;
  }
}

/** How many tasks closing would throw away: the cards, or what the pasted text would make. */
export function pastedCount(state: BulkDraftState): number {
  return state.step === "check" ? state.cards.length : parseBulkTasks(state.text).total;
}

/** The request body's tasks: trimmed, empty optional fields as null. */
export function toBulkTasks(cards: readonly DraftCard[]): BulkTaskInput[] {
  return cards.map((card) => ({
    title: card.title.trim(),
    columnId: card.columnId,
    description: card.description.trim() || null,
    priority: card.priority,
    assigneeId: card.assigneeId || null,
    dueDate: card.dueDate || null,
  }));
}

export function useBulkDraft() {
  return useReducer(bulkDraftReducer, initialDraft);
}
