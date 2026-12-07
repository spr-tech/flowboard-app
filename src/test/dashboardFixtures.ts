// Answers for the dashboard's tests: one signed-in user with two projects and a few tasks, and
// mockDashboard, which answers each dashboard endpoint like the API (any of them overridable).
import type {
  DashboardProject,
  DashboardStats,
  DashboardSummary,
  MyTask,
  MyTasksResponse,
} from "@/models/responses/dashboardResponses";
import type { ProjectSummary } from "@/models/responses/projectResponses";
import { projectSummary } from "@/test/projectFixtures";
import { jsonResponse, mockFetch } from "@/test/renderWithStore";
import { localToday } from "@/utilities/helpers/localToday";

export const today = localToday();
export const addDays = (count: number) => {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
};

export const summary: DashboardSummary = {
  firstName: "Alex",
  projectCount: 2,
  assignedOpen: 3,
  assignedProjectCount: 2,
  dueThisWeek: 1,
  overdue: 1,
  oldestOverdueDays: 2,
  completedThisWeek: 4,
};
export const project = {
  id: "p1",
  name: "Website relaunch",
  colour: "vermilion" as const,
  me: { role: "MEMBER" as const, permissions: null },
  doneColumnId: "done",
  reopenColumnId: "todo",
};
export const task = (id: string, title: string, dueDate: string | null, extra: Partial<MyTask> = {}): MyTask => ({
  id,
  title,
  priority: "MEDIUM",
  dueDate,
  completedAt: null,
  columnId: "todo",
  createdById: "demo",
  project,
  ...extra,
});
export const myTasks: MyTasksResponse = {
  groups: [
    { key: "overdue", tasks: [task("t1", "Fix sign-in", addDays(-2), { priority: "HIGH" })] },
    { key: "today", tasks: [task("t2", "Review pricing", today)] },
    { key: "none", tasks: [task("t3", "Explore WebSockets", null, { priority: "LOW" })] },
  ],
  completedThisWeek: [task("t9", "Set up the store", null, { completedAt: new Date().toISOString() })],
};
export const activity = [
  {
    id: "a1",
    action: "task.moved",
    meta: { title: "Landing copy", from: "To do", to: "Done" },
    createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
    actor: { id: "ada", name: "Ada", image: null },
    project: { id: "p1", name: "Website relaunch", colour: "vermilion" },
    task: { id: "t7", title: "Landing copy" },
  },
];

export const stats: DashboardStats = {
  completedPerDay: Array.from({ length: 14 }, (_, i) => ({ date: addDays(i - 13), count: i === 13 ? 2 : 0 })),
  openByPriority: { HIGH: 1, MEDIUM: 1, LOW: 1 },
  next7Days: Array.from({ length: 7 }, (_, i) => ({
    date: addDays(i),
    count: i === 0 ? 1 : 0,
    tasks:
      i === 0
        ? [
            {
              id: "t2",
              title: "Review pricing",
              priority: "HIGH" as const,
              project: { id: "p1", name: "Website relaunch", colour: "vermilion" as const },
            },
          ]
        : [],
  })),
};
/** A project but no tasks: what a new owner sees after creating their first board. */
export const emptyStats: DashboardStats = {
  completedPerDay: stats.completedPerDay.map(({ date }) => ({ date, count: 0 })),
  openByPriority: { HIGH: 0, MEDIUM: 0, LOW: 0 },
  next7Days: stats.next7Days.map(({ date }) => ({ date, count: 0, tasks: [] })),
};
export const noTasks: MyTasksResponse = { groups: [], completedThisWeek: [] };
export const dashboardProjects: DashboardProject[] = [
  {
    id: "p1",
    name: "Website relaunch",
    colour: "vermilion",
    taskCount: 10,
    doneCount: 4,
    overdueCount: 2,
    nextDueDate: addDays(1),
    members: [],
  },
];
export const myProjects = [
  projectSummary("p1", { name: "Website relaunch", me: { lastOpenedAt: "2026-11-20T10:00:00.000Z" } }),
  projectSummary("p2", { name: "Mobile app", me: { lastOpenedAt: "2026-11-22T10:00:00.000Z" } }),
];

export type DashboardMocks = {
  summary?: DashboardSummary;
  myTasks?: MyTasksResponse;
  stats?: DashboardStats;
  activity?: unknown[];
  projects?: ProjectSummary[];
  dashboardProjects?: DashboardProject[];
  onMove?: () => Response | Promise<Response>;
};

/** Answers like the API; the task move answers through `onMove`. */
export function mockDashboard(overrides: DashboardMocks = {}) {
  return mockFetch((request) => {
    const path = new URL(request.url).pathname;
    if (request.method === "PATCH") return overrides.onMove?.() ?? jsonResponse(200, {});
    if (path === "/api/dashboard/summary") return jsonResponse(200, overrides.summary ?? summary);
    if (path === "/api/me/tasks") return jsonResponse(200, overrides.myTasks ?? myTasks);
    if (path === "/api/projects") return jsonResponse(200, overrides.projects ?? myProjects);
    if (path === "/api/dashboard/projects") return jsonResponse(200, overrides.dashboardProjects ?? dashboardProjects);
    if (path === "/api/dashboard/stats") return jsonResponse(200, overrides.stats ?? stats);
    if (path === "/api/dashboard/activity") {
      return jsonResponse(200, { items: overrides.activity ?? activity, nextCursor: null });
    }
    return jsonResponse(200, {
      id: "ada-me",
      name: "Alex Morgan",
      email: "demo@example.com",
      image: null,
      hasPassword: true,
    });
  });
}
