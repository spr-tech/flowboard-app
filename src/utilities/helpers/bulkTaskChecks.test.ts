import { describe, expect, it } from "vitest";

import { bulkSuccessMessage, duplicateWarnings, firstProblem } from "./bulkTaskChecks";

const card = (key: string, title: string, description = "") => ({ key, title, description });
const columns = [
  { id: "todo", name: "To do" },
  { id: "doing", name: "In progress" },
  { id: "done", name: "Done" },
];

describe("duplicateWarnings", () => {
  it("flags titles already on the board, ignoring case and extra spaces, naming the column", () => {
    const warnings = duplicateWarnings(
      [card("c1", "  write THE   brief "), card("c2", "Something new")],
      [{ title: "Write the brief", columnId: "doing" }],
      columns
    );
    expect(warnings.get("c1")).toBe("Already on the board, in In progress");
    expect(warnings.has("c2")).toBe(false);
  });

  it("flags a title pasted twice on the later card, pointing at the first", () => {
    const warnings = duplicateWarnings(
      [card("c1", "Book venue"), card("c2", "Other"), card("c3", "book  venue"), card("c4", "BOOK VENUE")],
      [],
      columns
    );
    expect(warnings.has("c1")).toBe(false);
    expect(warnings.get("c3")).toBe("Same title as card 1");
    expect(warnings.get("c4")).toBe("Same title as card 1");
  });

  it("ignores empty titles", () => {
    expect(duplicateWarnings([card("c1", ""), card("c2", "  ")], [{ title: "", columnId: "todo" }], columns).size).toBe(
      0
    );
  });
});

describe("firstProblem", () => {
  it("is null when every card can be saved", () => {
    expect(firstProblem([card("c1", "A"), card("c2", "B")])).toBeNull();
  });

  it("points at the first card with no title, with the fix", () => {
    expect(firstProblem([card("c1", "A"), card("c2", "   "), card("c3", "")])).toEqual({
      key: "c2",
      field: "title",
      message: "Card 2 has no title. Fill it in or remove the card.",
    });
  });

  it("points at a title or description that is too long", () => {
    expect(firstProblem([card("c1", "a".repeat(201))])?.field).toBe("title");
    expect(firstProblem([card("c1", "A", "d".repeat(5001))])?.field).toBe("description");
  });

  it("blocks more than 50 cards and no cards at all", () => {
    const many = Array.from({ length: 52 }, (_, i) => card(`c${i}`, `T${i}`));
    expect(firstProblem(many)?.message).toBe("You can add 50 tasks at a time. Remove 2 cards to continue.");
    expect(firstProblem([])?.key).toBeNull();
  });
});

describe("bulkSuccessMessage", () => {
  it("lists the counts per column in board order", () => {
    const created = [
      ...Array.from({ length: 4 }, () => ({ columnId: "doing" })),
      ...Array.from({ length: 8 }, () => ({ columnId: "todo" })),
    ];
    expect(bulkSuccessMessage(created, columns)).toBe("12 tasks added: 8 in To do, 4 in In progress");
  });

  it("names the one column when they all went to it", () => {
    expect(bulkSuccessMessage([{ columnId: "todo" }, { columnId: "todo" }], columns)).toBe("2 tasks added to To do");
    expect(bulkSuccessMessage([{ columnId: "done" }], columns)).toBe("1 task added to Done");
  });
});
