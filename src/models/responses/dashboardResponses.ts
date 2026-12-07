// The dashboard's answers (docs/plan/04-api.md, "Dashboard"; docs/designs/app-screens.md).
// "My" means tasks assigned to me. Days are YYYY-MM-DD; moments are ISO strings.
import type { TaskPriority } from "@/models/responses/boardResponses";
import type { ProjectMemberPreview } from "@/models/responses/projectResponses";
import type { ProjectColour } from "@/utilities/enums/projectColours";
import type { ManagerPermissions } from "@/utilities/helpers/permissions";
import type { ProjectRole } from "./projectResponses";

/** GET /api/dashboard/summary. */
export type DashboardSummary = {
  firstName: string | null;
  /** 0 means a new user: the page shows only "Create your first project". */
  projectCount: number;
  /** My open tasks, and how many projects they're spread over ("across 3 projects"). */
  assignedOpen: number;
  assignedProjectCount: number;
  /** Open, due today or in the next 6 days. */
  dueThisWeek: number;
  /** Open, due before today. */
  overdue: number;
  /** How late the oldest overdue task is, in days ("oldest is 2 days late"); null when none. */
  oldestOverdueDays: number | null;
  /** Completed on one of the last 7 days (today included), in the browser's zone. */
  completedThisWeek: number;
};

export type DueGroupKey = "overdue" | "today" | "week" | "later" | "none";

export type MyTask = {
  id: string;
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
  completedAt: string | null;
  columnId: string;
  createdById: string;
  project: {
    id: string;
    name: string;
    colour: ProjectColour;
    /** My role there (and a manager's switches): the checkbox asks can("task.move"). */
    me: { role: ProjectRole; permissions: ManagerPermissions | null };
    /** Ticking the checkbox moves the task here. */
    doneColumnId: string;
    /** Unticking moves it here: the first column (team order) that isn't the done column. */
    reopenColumnId: string | null;
  };
};

/**
 * GET /api/me/tasks?group=due. Groups hold my open tasks only (a completed task is never Overdue,
 * Today or This week, like the stat cards' counts), in the order Overdue, Today, This week, Later,
 * No due date; empty groups are left out. A task ticked on the page stays struck through until the
 * refetch moves it out. `completedThisWeek` is for the Completed filter.
 */
export type MyTasksResponse = {
  groups: { key: DueGroupKey; tasks: MyTask[] }[];
  completedThisWeek: MyTask[];
};

/** GET /api/dashboard/projects: up to 5 progress rows, pinned first, then most recently opened. */
export type DashboardProject = {
  id: string;
  name: string;
  colour: ProjectColour;
  taskCount: number;
  doneCount: number;
  overdueCount: number;
  nextDueDate: string | null;
  members: ProjectMemberPreview[];
};

export type DayCount = { date: string; count: number };

/** GET /api/dashboard/stats. */
export type DashboardStats = {
  /** 14 days, oldest first, ending today: my tasks completed each day. */
  completedPerDay: DayCount[];
  /** My open tasks by priority. */
  openByPriority: Record<TaskPriority, number>;
  /**
   * 7 days from today: my open tasks due each day. `count` is always `tasks.length`: the strip's
   * dots and the day's list come from the same rows.
   */
  next7Days: DueDay[];
};

/** One day of the Next 7 days strip. */
export type DueDay = DayCount & { tasks: DueDayTask[] };

export type DueDayTask = {
  id: string;
  title: string;
  priority: TaskPriority;
  project: { id: string; name: string; colour: ProjectColour };
};

/** GET /api/dashboard/activity: one page, newest first. nextCursor is null on the last page. */
export type ActivityPage = { items: ActivityItem[]; nextCursor: string | null };

/** One Activity row, as the feeds show it. `meta` is whatever the action recorded. */
export type ActivityItem = {
  id: string;
  action: string;
  meta: Record<string, unknown> | null;
  createdAt: string;
  actor: { id: string; name: string | null; image: string | null };
  project: { id: string; name: string; colour: ProjectColour };
  task: { id: string; title: string } | null;
};
