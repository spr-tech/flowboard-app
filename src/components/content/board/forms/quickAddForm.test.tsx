import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { boardTask } from "@/test/projectFixtures";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { QuickAddForm } from "./quickAddForm";

function setUp(needsDescription = false) {
  const fetchMock = mockFetch(async (request) => {
    const body = (await request.clone().json()) as { title: string };
    return jsonResponse(201, boardTask("n1", { title: body.title }));
  });
  renderWithStore(
    <QuickAddForm projectId="p1" columnId="todo" columnName="To do" needsDescription={needsDescription} />
  );
  const posts = () => fetchMock.mock.calls.map(([r]) => r as Request).filter((r) => r.method === "POST");
  return { posts };
}

const openForm = () => userEvent.click(screen.getByRole("button", { name: "Add a task to To do" }));
const title = () => screen.getByRole("textbox", { name: "New task in To do" });

describe("QuickAddForm (owner and managers)", () => {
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
  it("stays open after adding, cleared and focused on the title", async () => {
    const { posts } = setUp(true);
    await openForm();
    await userEvent.type(title(), "Fix checkout");
    await userEvent.type(
      screen.getByRole("textbox", { name: "Description" }),
      "The button does nothing on Safari, customers can't pay."
    );
    await userEvent.click(screen.getByRole("button", { name: "Add task" }));

    await vi.waitFor(() => expect(posts()).toHaveLength(1));
    await vi.waitFor(() => expect(title()).toHaveFocus());
    expect(title()).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("");
    expect(screen.queryByText(/Esc to close/)).not.toBeInTheDocument();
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
