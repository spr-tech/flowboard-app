import { describe, expect, it } from "vitest";

import {
  buildCards,
  bulkDraftReducer,
  initialDraft,
  pastedCount,
  toBulkTasks,
  type BuildContext,
  type BulkDraftState,
} from "./useBulkDraft";

const columns = [
  { id: "todo", name: "To do" },
  { id: "doing", name: "In progress" },
];
const context: BuildContext = {
  columns,
  defaultColumn: columns[0],
  members: [
    { userId: "u1", name: "Alex Morgan", email: "alex@flowboard.app" },
    { userId: "u2", name: "Sam Lee", email: "sam@flowboard.app" },
    { userId: "u3", name: "Sam Rivera", email: "sam.r@flowboard.app" },
  ],
};

const run = (state: BulkDraftState, ...actions: Parameters<typeof bulkDraftReducer>[1][]) =>
  actions.reduce(bulkDraftReducer, state);

const SHEET = [
  "Title\tPriority\tDue\tAssignee\tColumn",
  "Write brief\turgent\t03/04/2026\tSam\tBacklog",
  "Book venue\tH\t2026-05-01\talex@flowboard.app\tin progress",
].join("\n");

describe("buildCards", () => {
  it("resolves every value and flags guesses on the right field", () => {
    const { summary, cards } = buildCards(SHEET, context);
    expect(summary).toEqual({ mode: "spreadsheet", columnCount: 5, ignoredHeaders: [], total: 2 });
    expect(cards[0]).toMatchObject({
      title: "Write brief",
      priority: "MEDIUM",
      dueDate: "2026-04-03",
      dueDateWrittenOut: "3 Apr 2026",
      assigneeId: "",
      columnId: "todo",
      warnings: {
        priority: "Priority 'urgent' not recognised, set to Medium",
        assigneeId: "2 members match 'Sam', left unassigned",
        columnId: "Column 'Backlog' not found, set to To do",
      },
    });
    expect(cards[1]).toMatchObject({ priority: "HIGH", assigneeId: "u1", columnId: "doing", warnings: {} });
    expect(cards[1].dueDateWrittenOut).toBeUndefined();
  });
});

describe("bulkDraftReducer", () => {
  const checked = () => run(initialDraft, { type: "textChanged", text: SHEET }, { type: "checked", context });

  it("an edit clears that field's warning and the written-out date", () => {
    const state = run(
      checked(),
      { type: "cardChanged", key: "card-0", field: "priority", value: "LOW" },
      { type: "cardChanged", key: "card-0", field: "dueDate", value: "2026-04-04" }
    );
    expect(state.cards[0].priority).toBe("LOW");
    expect(state.cards[0].warnings.priority).toBeUndefined();
    expect(state.cards[0].warnings.columnId).toBeDefined();
    expect(state.cards[0].dueDateWrittenOut).toBeUndefined();
  });

  it("Back then Check with the same text keeps every edit; new text rebuilds the cards", () => {
    const edited = run(checked(), { type: "cardChanged", key: "card-1", field: "title", value: "Book the venue" });
    const again = run(edited, { type: "backToPaste" }, { type: "checked", context });
    expect(again.cards[1].title).toBe("Book the venue");

    const rebuilt = run(
      again,
      { type: "backToPaste" },
      { type: "textChanged", text: "Only one" },
      { type: "checked", context }
    );
    expect(rebuilt.cards.map((c) => c.title)).toEqual(["Only one"]);
  });

  it("keeps the draft when a save fails, and clears the error once that card is edited or removed", () => {
    const failed = run(checked(), {
      type: "saveFailed",
      error: { key: "card-1", field: "columnId", message: "Pick a column on this board" },
    });
    expect(failed.cards).toEqual(checked().cards);
    expect(run(failed, { type: "cardChanged", key: "card-0", field: "title", value: "X" }).saveError).not.toBeNull();
    expect(run(failed, { type: "cardChanged", key: "card-1", field: "columnId", value: "todo" }).saveError).toBeNull();
    expect(run(failed, { type: "cardRemoved", key: "card-1" }).saveError).toBeNull();
  });

  it("Set all changes one field on every card and clears its warnings", () => {
    const state = run(checked(), { type: "allChanged", field: "columnId", value: "doing" });
    expect(state.cards.map((c) => c.columnId)).toEqual(["doing", "doing"]);
    expect(state.cards[0].warnings.columnId).toBeUndefined();
  });

  it("removing a card drops it; reset empties everything", () => {
    const state = run(checked(), { type: "cardRemoved", key: "card-0" });
    expect(state.cards.map((c) => c.key)).toEqual(["card-1"]);
    expect(run(state, { type: "reset" })).toEqual(initialDraft);
  });
});

describe("pastedCount", () => {
  it("counts what the text would make before Check, and the cards after", () => {
    const pasted = run(initialDraft, { type: "textChanged", text: "A\nB\n\nC" });
    expect(pastedCount(pasted)).toBe(3);
    const state = run(pasted, { type: "checked", context }, { type: "cardRemoved", key: "card-0" });
    expect(pastedCount(state)).toBe(2);
    expect(pastedCount(initialDraft)).toBe(0);
  });
});

describe("toBulkTasks", () => {
  it("trims, turns empty optional fields into null, and never sends a position", () => {
    const { cards } = buildCards("  Write brief  \tTwo pages\tLow", context);
    expect(toBulkTasks(cards)).toEqual([
      {
        title: "Write brief",
        columnId: "todo",
        description: "Two pages",
        priority: "LOW",
        assigneeId: null,
        dueDate: null,
      },
    ]);
  });
});
