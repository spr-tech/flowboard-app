import { describe, expect, it } from "vitest";

import { BULK_TASKS_MAX, describeParse, parseBulkTasks, splitSpreadsheet } from "./bulkTaskParse";

describe("parseBulkTasks, plain lines", () => {
  it("reads one task per line, stripping bullets and numbering and skipping blanks", () => {
    const text = "- Write brief\n• Book venue\n\n* Order food\n1. Send invites\n2) Print badges\n   \nPlain one\n";
    const result = parseBulkTasks(text);
    expect(result.mode).toBe("lines");
    expect(result.rows.map((r) => r.title)).toEqual([
      "Write brief",
      "Book venue",
      "Order food",
      "Send invites",
      "Print badges",
      "Plain one",
    ]);
    expect(result.total).toBe(6);
    expect(result.overLimit).toBe(false);
    expect(describeParse(result)).toBe("Read as 6 lines");
  });

  it("keeps numbers that are part of the title", () => {
    const result = parseBulkTasks("2026 roadmap\n3D model review\n10x the tests");
    expect(result.rows.map((r) => r.title)).toEqual(["2026 roadmap", "3D model review", "10x the tests"]);
  });

  it("handles Windows line endings and says 1 line", () => {
    const result = parseBulkTasks("Only task\r\n\r\n");
    expect(result.rows).toHaveLength(1);
    expect(describeParse(result)).toBe("Read as 1 line");
  });

  it("flags more than 50 tasks but still returns them all", () => {
    const text = Array.from({ length: BULK_TASKS_MAX + 1 }, (_, i) => `Task ${i}`).join("\n");
    const result = parseBulkTasks(text);
    expect(result.total).toBe(51);
    expect(result.overLimit).toBe(true);
    expect(parseBulkTasks(text.split("\n").slice(0, 50).join("\n")).overLimit).toBe(false);
  });

  it("returns nothing for empty or blank text", () => {
    expect(parseBulkTasks("").rows).toEqual([]);
    expect(parseBulkTasks("  \n\n ").total).toBe(0);
  });
});

describe("parseBulkTasks, spreadsheet", () => {
  it("uses title, description, priority, due date when there is no header", () => {
    const result = parseBulkTasks("Write brief\tTwo pages\tHigh\t2026-04-03\nBook venue\t\tLow\t");
    expect(result.mode).toBe("spreadsheet");
    expect(result.hasHeader).toBe(false);
    expect(result.rows[0]).toEqual({
      title: "Write brief",
      description: "Two pages",
      priority: "High",
      dueDate: "2026-04-03",
      assignee: "",
      column: "",
    });
    expect(result.rows[1].priority).toBe("Low");
    expect(describeParse(result)).toBe("Read as a spreadsheet, 4 columns");
  });

  it("reads a header in any order and any case, ignoring unknown headers", () => {
    const text = "STATUS\tTask Name\tAssigned to\tEstimate\tDue Date\nIn progress\tShip it\tSam\t3\t03/04/2026";
    const result = parseBulkTasks(text);
    expect(result.hasHeader).toBe(true);
    expect(result.total).toBe(1);
    expect(result.rows[0]).toMatchObject({
      title: "Ship it",
      column: "In progress",
      assignee: "Sam",
      dueDate: "03/04/2026",
      priority: "",
    });
    expect(result.ignoredHeaders).toEqual(["Estimate"]);
    expect(describeParse(result)).toBe("Read as a spreadsheet, 5 columns (ignored: Estimate)");
  });

  it("does not take a first data row for a header", () => {
    const result = parseBulkTasks("Name the project\tPick something short");
    expect(result.hasHeader).toBe(false);
    expect(result.ignoredHeaders).toEqual([]);
    expect(result.rows[0].title).toBe("Name the project");
  });

  it("keeps a quoted cell with line breaks as one cell, one row", () => {
    const text = 'Write brief\t"Line one\nLine two\n""quoted"" bit"\tHigh\nBook venue\tSmall\tLow';
    const result = parseBulkTasks(text);
    expect(result.total).toBe(2);
    expect(result.rows[0].description).toBe('Line one\nLine two\n"quoted" bit');
    expect(result.rows[1].title).toBe("Book venue");
  });

  it("skips blank rows and keeps a row with an empty title so the check step can flag it", () => {
    const result = parseBulkTasks("A\tdesc\n\t\t\n\tOrphan description\n");
    expect(result.rows.map((r) => r.title)).toEqual(["A", ""]);
    expect(result.rows[1].description).toBe("Orphan description");
  });

  it("switches to spreadsheet mode when any line has a tab", () => {
    const result = parseBulkTasks("Just a title\nOther\tWith description");
    expect(result.mode).toBe("spreadsheet");
    expect(result.rows[0].title).toBe("Just a title");
    expect(result.rows[1].description).toBe("With description");
  });

  it("strips bullets from spreadsheet titles too", () => {
    expect(parseBulkTasks("- Write brief\tdesc").rows[0].title).toBe("Write brief");
  });
});

describe("splitSpreadsheet", () => {
  it("handles CRLF and a trailing tab", () => {
    expect(splitSpreadsheet("a\tb\t\r\nc\td")).toEqual([
      ["a", "b", ""],
      ["c", "d"],
    ]);
  });

  it("keeps a tab inside a quoted cell", () => {
    expect(splitSpreadsheet('"a\tb"\tc')).toEqual([["a\tb", "c"]]);
  });
});
