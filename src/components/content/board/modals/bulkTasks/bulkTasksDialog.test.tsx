import { act, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/ui/toast/toast";
import { dialogOpened, selectOpenDialog } from "@/stores/uiSlice";
import { boardTask, projectDetail } from "@/test/projectFixtures";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { BulkTasksDialog, STEP_CLICK_GUARD_MS } from "./bulkTasksDialog";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

const project = projectDetail({ tasks: [boardTask("old", { title: "Write the brief", columnId: "doing" })] });
const members = [
  {
    id: "demo",
    name: "Alex Morgan",
    email: "alex@flowboard.app",
    image: null,
    role: "OWNER",
    permissions: null,
    taskCount: 0,
  },
  {
    id: "sam",
    name: "Sam Rivera",
    email: "sam@flowboard.app",
    image: null,
    role: "MEMBER",
    permissions: null,
    taskCount: 0,
  },
];

type Answer = (request: Request) => Response | Promise<Response>;

function open(answer: Answer = created) {
  const fetchMock = mockFetch((request) =>
    request.url.endsWith("/members") ? jsonResponse(200, members) : answer(request)
  );
  const result = renderWithStore(<BulkTasksDialog project={project} />);
  act(() => {
    result.store.dispatch(dialogOpened({ kind: "bulkTasks" }));
  });
  const posts = () => fetchMock.mock.calls.map(([r]) => r as Request).filter((r) => r.method === "POST");
  return { ...result, posts };
}

/** Answers the bulk request with tasks matching what was sent. */
async function created(request: Request) {
  const body = (await request.clone().json()) as { tasks: { title: string; columnId: string }[] };
  return jsonResponse(201, { tasks: body.tasks.map((t, i) => boardTask(`n${i}`, t)) });
}

async function paste(text: string) {
  const box = screen.getByRole("textbox", { name: "Your tasks" });
  await userEvent.click(box);
  await userEvent.paste(text);
}

/** Clicks "Check N tasks", then lets the double-tap guard pass (only Date is faked in this file). */
async function checkTasks(name: string) {
  await userEvent.click(screen.getByRole("button", { name }));
  vi.setSystemTime(Date.now() + STEP_CLICK_GUARD_MS);
}

const cards = () => within(screen.getByRole("list", { name: "Tasks to create" })).getAllByRole("group");

describe("BulkTasksDialog", () => {
  beforeEach(() => {
    vi.mocked(toast).mockClear();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-07T09:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("pastes, says how it read them, checks, creates all, toasts and closes", async () => {
    const { store, posts } = open(created);

    await paste("- Write brief\n- Book venue\n- Order food");
    expect(screen.getByText("Read as 3 lines")).toBeInTheDocument();
    await checkTasks("Check 3 tasks");

    expect(screen.getByRole("dialog", { name: "Check 3 tasks" })).toBeInTheDocument();
    expect(cards()).toHaveLength(3);
    await userEvent.selectOptions(within(cards()[1]).getByRole("combobox", { name: "Column" }), "doing");
    await userEvent.click(screen.getByRole("button", { name: "Create 3 tasks" }));

    await vi.waitFor(() => expect(selectOpenDialog(store.getState())).toBeNull());
    expect(await posts()[0].json()).toEqual({
      tasks: [
        {
          title: "Write brief",
          columnId: "todo",
          description: null,
          priority: "MEDIUM",
          assigneeId: null,
          dueDate: null,
        },
        {
          title: "Book venue",
          columnId: "doing",
          description: null,
          priority: "MEDIUM",
          assigneeId: null,
          dueDate: null,
        },
        {
          title: "Order food",
          columnId: "todo",
          description: null,
          priority: "MEDIUM",
          assigneeId: null,
          dueDate: null,
        },
      ],
    });
    expect(toast).toHaveBeenCalledWith({ type: "success", message: "3 tasks added: 2 in To do, 1 in In progress" });
  });

  it("reads a spreadsheet with a header, flags guesses, and matches an assignee by email", async () => {
    open();
    await paste("Title\tAssignee\tPriority\tDue\tEstimate\nShip it\tsam@flowboard.app\turgent\t03/04/2026\t3");

    expect(screen.getByText("Read as a spreadsheet, 5 columns (ignored: Estimate)")).toBeInTheDocument();
    await checkTasks("Check 1 task");

    const card = cards()[0];
    expect(within(card).getByRole("combobox", { name: "Assignee" })).toHaveValue("sam");
    expect(within(card).getByText("Priority 'urgent' not recognised, set to Medium")).toBeInTheDocument();
    expect(within(card).getByText("3 Apr 2026")).toBeInTheDocument();
  });

  it("warns about duplicates against the board and within the paste", async () => {
    open();
    await paste("write the  BRIEF\nBook venue\nbook venue");
    await checkTasks("Check 3 tasks");

    expect(within(cards()[0]).getByText("Already on the board, in In progress")).toBeInTheDocument();
    expect(within(cards()[2]).getByText("Same title as card 2")).toBeInTheDocument();
  });

  it("a card with no title: Create points at it instead of sending", async () => {
    const { posts } = open();
    await paste("A\tdesc\n\tOrphan description");
    await checkTasks("Check 2 tasks");

    expect(screen.getByRole("alert")).toHaveTextContent("Card 2 has no title. Fill it in or remove the card.");
    await userEvent.click(screen.getByRole("button", { name: "Create 2 tasks" }));
    expect(within(cards()[1]).getByRole("textbox", { name: "Title" })).toHaveFocus();
    expect(posts()).toHaveLength(0);

    await userEvent.click(screen.getByRole("button", { name: "Remove card 2" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create 1 task" })).toBeEnabled();
  });

  it("keeps every edit when saving fails and points at the problem card", async () => {
    const { store } = open(() =>
      jsonResponse(400, {
        error: {
          code: "COLUMN_NOT_FOUND",
          message: "Task 2: that column isn't on this board.",
          fields: { "tasks.1.columnId": "Pick a column on this board" },
        },
      })
    );
    await paste("One\nTwo");
    await checkTasks("Check 2 tasks");
    await userEvent.clear(within(cards()[0]).getByRole("textbox", { name: "Title" }));
    await userEvent.type(within(cards()[0]).getByRole("textbox", { name: "Title" }), "One edited");
    await userEvent.click(screen.getByRole("button", { name: "Create 2 tasks" }));

    const column = await vi.waitFor(() => {
      const field = within(cards()[1]).getByRole("combobox", { name: "Column" });
      expect(field).toHaveFocus();
      return field;
    });
    expect(within(cards()[1]).getByText("Pick a column on this board")).toBeInTheDocument();
    expect(within(cards()[0]).getByRole("textbox", { name: "Title" })).toHaveValue("One edited");
    expect(column).toHaveAttribute("aria-invalid", "true");
    expect(selectOpenDialog(store.getState())).toEqual({ kind: "bulkTasks" });
    expect(toast).not.toHaveBeenCalled();
  });

  it("can't be submitted twice while saving", async () => {
    let release: (response: Response) => void = () => {};
    const { posts } = open(() => new Promise<Response>((resolve) => (release = resolve)));
    await paste("One");
    await checkTasks("Check 1 task");

    const create = screen.getByRole("button", { name: "Create 1 task" });
    await userEvent.click(create);
    expect(screen.getByRole("button", { name: "Creating…" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Creating…" }));
    fireEvent.click(screen.getByRole("button", { name: "Creating…" }));

    expect(posts()).toHaveLength(1);
    await act(async () => release(jsonResponse(201, { tasks: [boardTask("n0")] })));
  });

  describe("every way of closing asks once something is pasted", () => {
    const closeRoutes: [string, () => Promise<void> | void][] = [
      ["Escape", () => userEvent.keyboard("{Escape}")],
      ["the × button", () => userEvent.click(screen.getByRole("button", { name: "Close" }))],
      [
        "clicking outside",
        () => {
          const overlay = document.querySelector("[data-slot='dialog-overlay']") ?? document.body;
          fireEvent.pointerDown(overlay);
          fireEvent.pointerUp(overlay);
          fireEvent.click(overlay);
        },
      ],
    ];

    it.each(closeRoutes)("%s", async (_, closeIt) => {
      const { store } = open();
      await paste("A\nB");
      await act(async () => closeIt());

      expect(await screen.findByRole("dialog", { name: "Discard 2 pasted tasks?" })).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
      expect(screen.getByRole("textbox", { name: "Your tasks" })).toHaveValue("A\nB");

      await act(async () => closeIt());
      await userEvent.click(await screen.findByRole("button", { name: "Discard" }));
      expect(selectOpenDialog(store.getState())).toBeNull();
    });

    it("closes straight away when nothing is pasted", async () => {
      const { store } = open();
      await userEvent.keyboard("{Escape}");
      expect(selectOpenDialog(store.getState())).toBeNull();
    });

    it("asks on the check step too, counting the cards", async () => {
      open();
      await paste("A\nB\nC");
      await checkTasks("Check 3 tasks");
      await userEvent.click(screen.getByRole("button", { name: "Remove card 1" }));
      await userEvent.keyboard("{Escape}");
      expect(await screen.findByRole("dialog", { name: "Discard 2 pasted tasks?" })).toBeInTheDocument();
    });
  });
  it("ignores Create for a moment after Check, so a double-tap can't skip the review", async () => {
    const { posts } = open(created);
    await paste("- Write brief");
    await userEvent.click(screen.getByRole("button", { name: "Check 1 task" }));

    // The second tap of a double-tap lands on Create, in the same spot.
    await userEvent.click(screen.getByRole("button", { name: "Create 1 task" }));
    vi.setSystemTime(Date.now() + STEP_CLICK_GUARD_MS - 1);
    await userEvent.click(screen.getByRole("button", { name: "Create 1 task" }));
    expect(posts()).toHaveLength(0);

    vi.setSystemTime(Date.now() + 1);
    await userEvent.click(screen.getByRole("button", { name: "Create 1 task" }));
    await vi.waitFor(() => expect(posts()).toHaveLength(1));
  });

  it("over 50 tasks, Create is disabled (not just ignored) and the note says how many to remove", async () => {
    const { posts } = open(created);
    await paste(Array.from({ length: 52 }, (_, i) => `- Task ${i + 1}`).join("\n"));
    await checkTasks("Check 52 tasks");

    expect(screen.getByRole("button", { name: "Create 52 tasks" })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("Remove 2 cards to continue.");
    expect(posts()).toHaveLength(0);
  });
});
