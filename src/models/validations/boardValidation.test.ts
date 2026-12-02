import { describe, expect, it } from "vitest";

import { BULK_TASKS_MAX, bulkCreateTasksSchema, TASK_TITLE_MAX } from "./boardValidation";

const task = (overrides: Record<string, unknown> = {}) => ({ title: "Write brief", columnId: "col1", ...overrides });
const tasks = (n: number) => Array.from({ length: n }, (_, i) => task({ title: `Task ${i}` }));

describe("bulkCreateTasksSchema", () => {
  it("accepts 1 to 50 tasks with every optional field", () => {
    const full = task({
      description: "Two pages",
      priority: "HIGH",
      assigneeId: "u1",
      dueDate: "2026-04-03",
    });
    expect(bulkCreateTasksSchema.safeParse({ tasks: [full] }).success).toBe(true);
    expect(bulkCreateTasksSchema.safeParse({ tasks: tasks(BULK_TASKS_MAX) }).success).toBe(true);
    expect(bulkCreateTasksSchema.safeParse({ tasks: [task({ assigneeId: null, dueDate: null })] }).success).toBe(
      true,
    );
  });

  it("refuses 0 or 51 tasks", () => {
    expect(bulkCreateTasksSchema.safeParse({ tasks: [] }).success).toBe(false);
    expect(bulkCreateTasksSchema.safeParse({ tasks: tasks(BULK_TASKS_MAX + 1) }).success).toBe(false);
  });

  it("trims titles and refuses a spaces-only title", () => {
    const parsed = bulkCreateTasksSchema.parse({ tasks: [task({ title: "  Write brief  " })] });
    expect(parsed.tasks[0].title).toBe("Write brief");
    const blank = bulkCreateTasksSchema.safeParse({ tasks: [task({ title: "   " })] });
    expect(blank.success).toBe(false);
    expect(blank.error?.issues[0].path).toEqual(["tasks", 0, "title"]);
  });

  it("refuses a title over 200 characters", () => {
    const long = task({ title: "a".repeat(TASK_TITLE_MAX + 1) });
    expect(bulkCreateTasksSchema.safeParse({ tasks: [long] }).success).toBe(false);
  });

  it("never accepts a position", () => {
    expect(bulkCreateTasksSchema.safeParse({ tasks: [task({ position: 1000 })] }).success).toBe(false);
  });

  it("refuses an unknown priority, a bad date and a missing column", () => {
    expect(bulkCreateTasksSchema.safeParse({ tasks: [task({ priority: "URGENT" })] }).success).toBe(false);
    expect(bulkCreateTasksSchema.safeParse({ tasks: [task({ dueDate: "2026-02-31" })] }).success).toBe(false);
    expect(bulkCreateTasksSchema.safeParse({ tasks: [{ title: "No column" }] }).success).toBe(false);
  });
});
