import { describe, expect, it } from "vitest";

import {
  looseKey,
  resolveAssignee,
  resolveColumn,
  resolveDueDate,
  resolvePriority,
  writeOutDate,
} from "./bulkTaskValues";

describe("resolvePriority", () => {
  it.each([
    ["High", "HIGH"],
    ["h", "HIGH"],
    ["1", "HIGH"],
    ["P1", "HIGH"],
    ["medium", "MEDIUM"],
    ["Med", "MEDIUM"],
    ["M", "MEDIUM"],
    ["2", "MEDIUM"],
    ["normal", "MEDIUM"],
    ["LOW", "LOW"],
    ["l", "LOW"],
    ["3", "LOW"],
    ["  low  ", "LOW"],
  ])("reads %s as %s", (raw, expected) => {
    expect(resolvePriority(raw)).toEqual({ value: expected });
  });

  it("uses Medium without a warning when empty", () => {
    expect(resolvePriority("")).toEqual({ value: "MEDIUM" });
  });

  it("falls back to Medium with a warning when unknown", () => {
    expect(resolvePriority("urgent")).toEqual({
      value: "MEDIUM",
      warning: "Priority 'urgent' not recognised, set to Medium",
    });
  });
});

describe("resolveDueDate", () => {
  it("reads YYYY-MM-DD without a written-out date", () => {
    expect(resolveDueDate("2026-04-03")).toEqual({ value: "2026-04-03" });
    expect(resolveDueDate("2026-4-3")).toEqual({ value: "2026-04-03" });
  });

  it("reads DD/MM/YYYY day first", () => {
    expect(resolveDueDate("25/12/2026")).toEqual({ value: "2026-12-25" });
    expect(resolveDueDate("25-12-2026").value).toBe("2026-12-25");
    expect(resolveDueDate("25.12.2026").value).toBe("2026-12-25");
  });

  it("writes the date out when day and month could be swapped", () => {
    expect(resolveDueDate("03/04/2026")).toEqual({ value: "2026-04-03", writtenOut: "3 Apr 2026" });
    expect(resolveDueDate("12/12/2026").writtenOut).toBe("12 Dec 2026");
    expect(resolveDueDate("13/04/2026").writtenOut).toBeUndefined();
  });

  it("rejects impossible dates", () => {
    expect(resolveDueDate("31/02/2026")).toEqual({
      value: null,
      warning: "Due date '31/02/2026' is not a real date, left empty",
    });
    expect(resolveDueDate("2026-13-01").value).toBeNull();
    expect(resolveDueDate("31/04/2026").value).toBeNull();
    expect(resolveDueDate("29/02/2025").value).toBeNull();
  });

  it("accepts 29 February in leap years", () => {
    expect(resolveDueDate("29/02/2028").value).toBe("2028-02-29");
    expect(resolveDueDate("2000-02-29").value).toBe("2000-02-29");
    expect(resolveDueDate("2100-02-29").value).toBeNull();
  });

  it("returns null with no warning when empty, and a warning when unreadable", () => {
    expect(resolveDueDate("  ")).toEqual({ value: null });
    expect(resolveDueDate("next week")).toEqual({
      value: null,
      warning: "Due date 'next week' not recognised, left empty",
    });
    expect(resolveDueDate("04/03/26").value).toBeNull();
  });

  it("does not depend on the machine's time zone", () => {
    // The test time zone is America/New_York; a Date-based parse of midnight UTC would slip a day.
    expect(resolveDueDate("01/01/2027").value).toBe("2027-01-01");
    expect(writeOutDate("2027-01-01")).toBe("1 Jan 2027");
  });
});

describe("resolveAssignee", () => {
  const members = [
    { userId: "u1", name: "Demo Owner", email: "demo@flowboard.app" },
    { userId: "u2", name: "Sam Lee", email: "sam@flowboard.app" },
    { userId: "u3", name: "Sam Okafor", email: "sam.o@flowboard.app" },
    { userId: "u4", name: "Ada   Obi", email: "ada@flowboard.app" },
    { userId: "u5", name: null, email: "noname@flowboard.app" },
  ];

  it("matches by email, ignoring case", () => {
    expect(resolveAssignee("SAM@flowboard.app", members)).toEqual({ value: "u2" });
    expect(resolveAssignee("noname@flowboard.app", members)).toEqual({ value: "u5" });
  });

  it("matches by full name, ignoring case and extra spaces", () => {
    expect(resolveAssignee("sam  lee", members)).toEqual({ value: "u2" });
    expect(resolveAssignee("Ada Obi", members)).toEqual({ value: "u4" });
  });

  it("matches a unique first name", () => {
    expect(resolveAssignee("demo", members)).toEqual({ value: "u1" });
  });

  it("flags a name that matches two members and leaves the task unassigned", () => {
    expect(resolveAssignee("Sam", members)).toEqual({
      value: null,
      warning: "2 members match 'Sam', left unassigned",
    });
  });

  it("flags someone who is not a member", () => {
    expect(resolveAssignee("Zed", members)).toEqual({
      value: null,
      warning: "Assignee 'Zed' is not a member, left unassigned",
    });
  });

  it("is unassigned without a warning when empty", () => {
    expect(resolveAssignee("", members)).toEqual({ value: null });
  });
});

describe("resolveColumn", () => {
  const columns = [
    { id: "c1", name: "To do" },
    { id: "c2", name: "In progress" },
    { id: "c3", name: "Done" },
  ];

  it("matches by name, ignoring case and extra spaces", () => {
    expect(resolveColumn(" in  PROGRESS ", columns, columns[0])).toEqual({ value: "c2" });
  });

  it("uses the fallback without a warning when empty", () => {
    expect(resolveColumn("", columns, columns[0])).toEqual({ value: "c1" });
  });

  it("uses the fallback with a warning when unknown", () => {
    expect(resolveColumn("Backlog", columns, columns[0])).toEqual({
      value: "c1",
      warning: "Column 'Backlog' not found, set to To do",
    });
  });
});

describe("looseKey", () => {
  it("lower-cases, trims and collapses spaces", () => {
    expect(looseKey("  Write   THE brief ")).toBe("write the brief");
  });
});
