import { describe, expect, it } from "vitest";

import { MY_TASKS_PAGE_SIZE, pageOfGroups } from "./myTasksPages";

const group = (key: string, count: number) => ({
  key,
  tasks: Array.from({ length: count }, (_, index) => `${key}-${index + 1}`),
});
const shape = (groups: { key: string; tasks: string[] }[]) =>
  groups.map(({ key, tasks }) => `${key}:${tasks.join(",")}`);

describe("pageOfGroups", () => {
  const groups = [group("overdue", 2), group("today", 3), group("week", 4), group("none", 1)];

  it("shows 6 tasks a page, filling pages in group order", () => {
    expect(MY_TASKS_PAGE_SIZE).toBe(6);
    const first = pageOfGroups(groups, 0);

    expect(first.pageCount).toBe(2);
    expect(shape(first.groups)).toEqual([
      "overdue:overdue-1,overdue-2",
      "today:today-1,today-2,today-3",
      "week:week-1",
    ]);
  });

  it("carries a split group onto the next page with only that page's tasks", () => {
    const second = pageOfGroups(groups, 1);

    expect(second.page).toBe(1);
    expect(shape(second.groups)).toEqual(["week:week-2,week-3,week-4", "none:none-1"]);
  });

  it("keeps the page inside the pages there are", () => {
    expect(pageOfGroups(groups, 7).page).toBe(1);
    expect(pageOfGroups(groups, -1).page).toBe(0);
    expect(pageOfGroups([], 3)).toEqual({ groups: [], page: 0, pageCount: 1 });
  });

  it("keeps the group's other fields", () => {
    const [only] = pageOfGroups([{ ...group("today", 1), name: "Today" }], 0).groups;

    expect(only).toEqual({ key: "today", name: "Today", tasks: ["today-1"] });
  });
});
