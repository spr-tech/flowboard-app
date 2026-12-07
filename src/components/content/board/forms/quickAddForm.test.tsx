import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { boardTask } from "@/test/projectFixtures";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { QuickAddForm } from "./quickAddForm";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

function setUp(needsDescription = false) {
  const fetchMock = mockFetch(async (request) => {
    const body = (await request.clone().json()) as { title: string };
    return jsonResponse(201, boardTask("n1", { title: body.title }));
  });
  const { store } = renderWithStore(
    <QuickAddForm projectId="p1" columnId="todo" columnName="To do" needsDescription={needsDescription} />
  );
  const posts = () => fetchMock.mock.calls.map(([r]) => r as Request).filter((r) => r.method === "POST");
  return { posts, store };
}

const openForm = () => userEvent.click(screen.getByRole("button", { name: "Add a task to To do" }));
const title = () => screen.getByRole("textbox", { name: "New task in To do" });

describe("QuickAddForm (owner and managers)", () => {
  it("adds the task, highlights it without scrolling, and stays open for the next one", async () => {
    const { posts, store } = setUp();
    await openForm();
    await userEvent.type(title(), "Write copy{Enter}");

    await vi.waitFor(() => expect(store.getState().ui.justCreated.taskIds).toEqual(["n1"]));
    // Highlighted, but no card to scroll to: the field stays in view.
    expect(store.getState().ui.justCreated.scrollToId).toBeNull();
    expect(await posts()[0]?.json()).toEqual({ title: "Write copy", columnId: "todo" });
    await vi.waitFor(() => expect(title()).toHaveValue(""));
  });

  it("stays open after adding, empty and focused for the next task", async () => {
    const { posts } = setUp();
    await openForm();
    await userEvent.type(title(), "Book venue{Enter}");

    await vi.waitFor(() => expect(posts()).toHaveLength(1));
    await vi.waitFor(() => expect(title()).toHaveFocus());
    expect(title()).toHaveValue("");
    expect(screen.getByText("Enter to add")).toBeInTheDocument();
    expect(screen.queryByText(/Esc to close/)).not.toBeInTheDocument();
  });

  it("closes with the × button", async () => {
    setUp();
    await openForm();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add a task to To do" })).toBeInTheDocument();
  });

  it("still closes with Esc", async () => {
    setUp();
    await openForm();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});

describe("MemberTaskForm (the member rule)", () => {
  async function addOne() {
    await openForm();
    await userEvent.type(title(), "Fix checkout");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Description" }),
      "The button does nothing on Safari, customers can't pay."
    );
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));
  }

  it("stays open after adding, cleared and focused on the title", async () => {
    const { posts } = setUp(true);
    await addOne();

    await vi.waitFor(() => expect(posts()).toHaveLength(1));
    await vi.waitFor(() => expect(title()).toHaveFocus());
    expect(title()).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("");
    expect(screen.queryByText(/Esc to close/)).not.toBeInTheDocument();
  });

  it("highlights the new task without scrolling to it, so the open form stays in view", async () => {
    const { posts, store } = setUp(true);
    await addOne();

    await vi.waitFor(() => expect(store.getState().ui.justCreated.taskIds).toEqual(["n1"]));
    expect(store.getState().ui.justCreated.scrollToId).toBeNull();
    // scrollToNew is a client-only flag: it never reaches the API.
    expect(await posts()[0]?.json()).toEqual({
      title: "Fix checkout",
      description: "The button does nothing on Safari, customers can't pay.",
      columnId: "todo",
    });
  });

  it("closes with the × button or Esc", async () => {
    setUp(true);
    await openForm();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    await openForm();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });
});
