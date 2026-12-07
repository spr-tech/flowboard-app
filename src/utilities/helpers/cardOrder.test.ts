import { describe, expect, it } from "vitest";

import { orderCards, personalAboveIndex, toCardOrder, withCardPlaced } from "./cardOrder";

const cards = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe("toCardOrder", () => {
  it("keeps well-formed columns and drops the rest", () => {
    expect(toCardOrder({ a: ["1", "2"], b: "x", c: [1] })).toEqual({ a: ["1", "2"] });
    expect(toCardOrder(null)).toBeNull();
    expect(toCardOrder(["a"])).toBeNull();
    expect(toCardOrder({})).toBeNull();
  });
});

describe("orderCards", () => {
  it("follows the team order with no personal order", () => {
    expect(ids(orderCards(cards("a", "b", "c"), undefined))).toEqual(["a", "b", "c"]);
  });

  it("uses my order, ignoring cards that left the column", () => {
    expect(ids(orderCards(cards("a", "b", "c"), ["c", "gone", "a", "b"]))).toEqual(["c", "a", "b"]);
  });

  it("puts a new card in at its team position: after the card before it in the team order", () => {
    // Team: a, new, b, c. Mine: c, a, b. "new" follows a.
    expect(ids(orderCards(cards("a", "new", "b", "c"), ["c", "a", "b"]))).toEqual(["c", "a", "new", "b"]);
    // A new card at the top of the team order goes first.
    expect(ids(orderCards(cards("new", "a", "b"), ["b", "a"]))).toEqual(["new", "b", "a"]);
  });
});

describe("withCardPlaced", () => {
  it("writes the target column in full and drops the card from the source column", () => {
    expect(
      withCardPlaced({ todo: ["t", "x"], done: ["z"] }, ["a", "b"], {
        taskId: "t",
        index: 1,
        toColumnId: "doing",
        fromColumnId: "todo",
      })
    ).toEqual({ todo: ["x"], done: ["z"], doing: ["a", "t", "b"] });
  });

  it("reorders within one column, clamping the index", () => {
    expect(
      withCardPlaced(null, ["a", "t", "b"], { taskId: "t", index: 9, toColumnId: "todo", fromColumnId: "todo" })
    ).toEqual({ todo: ["a", "b", "t"] });
  });
});

describe("personalAboveIndex", () => {
  it("with no drop spot (Team view, the drawer, the dashboard), puts the card at the top of my order", () => {
    expect(personalAboveIndex(["a", "b", "c"])).toBe(-1);
    expect(personalAboveIndex([])).toBe(-1);
  });

  it("with neighbours, places it between them, like a drop in Your view", () => {
    expect(personalAboveIndex(["a", "b", "c"], "a", "b")).toBe(0);
    expect(personalAboveIndex(["a", "b", "c"], "c")).toBe(2);
    expect(personalAboveIndex(["a", "b", "c"], undefined, "a")).toBe(-1);
  });

  it("returns null when a neighbour isn't in my order any more", () => {
    expect(personalAboveIndex(["a", "b"], "gone")).toBeNull();
  });
});
