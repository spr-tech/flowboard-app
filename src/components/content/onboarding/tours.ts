// The text of every guided tour (docs/plan/01-product-and-flows.md, "Guided tours"). Each step
// points at an element marked data-tour="..." (or a section id). Steps whose element isn't on
// screen are left out when the tour starts, so role-only steps simply don't show for others.
import type { TourStep } from "@/components/ui/tour/guidedTour";
import type { TourName } from "@/utilities/enums/tourNames";

const at = (name: string) => `[data-tour="${name}"]`;

const dashboard: TourStep[] = [
  {
    title: "Welcome to Flowboard",
    description: "A quick look around. It takes under a minute, and you can skip it any time with ×.",
  },
  {
    element: at("create-first-project"),
    title: "Start with a project",
    description: "A project gets its own board with To do, In progress and Done, ready for your first task.",
  },
  {
    element: at("stat-cards"),
    title: "Your week at a glance",
    description: "Assigned to you, due this week, overdue and completed. Click a card to filter your tasks below.",
  },
  {
    element: at("my-tasks"),
    title: "My tasks",
    description: "Everything assigned to you, grouped by when it's due. Tick a task to move it to its done column.",
  },
  {
    element: at("project-progress"),
    title: "Project progress",
    description: "How far along each of your projects is, and its next deadline.",
  },
  {
    element: at("team-activity"),
    title: "Team activity",
    description: "What your teammates have done lately across your projects.",
  },
  {
    element: at("sidebar-nav"),
    title: "Find your way",
    description: "Dashboard, Projects and Settings are always here, with your pinned and recent projects below.",
    side: "right",
  },
  {
    element: at("create-button"),
    title: "Create from anywhere",
    description: "Start a new project from any screen.",
    side: "bottom",
  },
];

const board: TourStep[] = [
  {
    element: at("column"),
    title: "Columns are stages",
    description: "Each column is a step in your work, like To do, In progress and Done. Tasks move left to right.",
  },
  {
    element: `${at("column")}[data-done]`,
    title: "The done column",
    description: "Moving a task here marks it complete. It counts towards progress and the dashboard.",
  },
  {
    element: at("column-menu"),
    title: "Column options",
    description: "Rename a column, choose the done column, or delete one. What you can do here depends on your role.",
  },
  {
    element: at("add-column"),
    title: "Add a column",
    description: "Add a stage your team needs, such as Review or Blocked.",
  },
  {
    element: at("add-task"),
    title: "Add a task",
    description: "Add a task at the bottom of any column. Give it a short, clear title.",
  },
  {
    element: at("task-card"),
    title: "Move and open tasks",
    description:
      "Drag a card to another column as work moves on, or up and down to reorder. Click it to see and edit the details.",
  },
  {
    element: at("board-views"),
    title: "Your view and Team view",
    description:
      "Your view keeps your own order of columns and cards, only for you. Team view shows the board as the team has it.",
  },
  {
    element: at("board-filters"),
    title: "Filters",
    description: "Show only one priority, or only your own tasks.",
  },
  {
    element: at("invite"),
    title: "Bring your team",
    description: "Invite people by email. They join as members and can start picking up tasks.",
  },
];

const task: TourStep[] = [
  {
    element: at("task-title"),
    title: "Title and description",
    description: "Say what needs doing. Changes save automatically.",
  },
  {
    element: at("task-column"),
    title: "Column",
    description: "Where the task is on the board. Changing it here moves the card, just like dragging it.",
  },
  {
    element: at("task-assignee"),
    title: "Assignee",
    description: "Who's doing it. Members can take an unassigned task with Assign to me.",
  },
  {
    element: at("task-priority"),
    title: "Priority",
    description: "Low, Medium or High. Board filters and the dashboard use it.",
  },
  {
    element: at("task-due"),
    title: "Due date",
    description: "The day it's due. It shows on the card and in everyone's dashboard.",
  },
  {
    element: at("task-notes"),
    title: "Notes",
    description: "Leave short updates for the team, such as progress or a question.",
  },
  {
    element: at("task-history"),
    title: "History",
    description: "Who created the task and what changed since.",
  },
];

const projectSettings: TourStep[] = [
  {
    element: "#settings-general",
    title: "General",
    description: "The project's name, colour and description, as everyone sees them.",
  },
  {
    element: "#settings-columns",
    title: "Columns",
    description: "Add, rename, reorder and delete the board's columns, and choose which one means done.",
  },
  {
    element: "#settings-tasks",
    title: "Tasks",
    description: "How members pick up work from the unassigned pool.",
  },
  {
    element: "#settings-members",
    title: "Members",
    description: "Invite people, change roles and what managers may do, or remove someone.",
  },
  {
    element: "#settings-danger",
    title: "Danger zone",
    description: "Delete the project (owner) or leave it. These can't be undone.",
  },
];

export const TOURS: Record<TourName, TourStep[]> = { dashboard, board, task, projectSettings };
