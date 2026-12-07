import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { boardTask } from "@/test/projectFixtures";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { QuickAddForm } from "./quickAddForm";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

describe("QuickAddForm", () => {
  it("adds the task, highlights it without scrolling, and stays open for the next one", async () => {
    const fetchMock = mockFetch(() => jsonResponse(201, boardTask("new", { title: "Write copy" })));
    const { store } = renderWithStore(<QuickAddForm projectId="p1" columnId="todo" columnName="To do" />);

    await userEvent.click(screen.getByRole("button", { name: "Add a task to To do" }));
    await userEvent.type(screen.getByRole("textbox", { name: "New task in To do" }), "Write copy{Enter}");

    await vi.waitFor(() => expect(store.getState().ui.justCreated.taskIds).toEqual(["new"]));
    // Highlighted, but no card to scroll to: the field stays in view.
    expect(store.getState().ui.justCreated.scrollToId).toBeNull();
    const post = fetchMock.mock.calls.map(([r]) => r as Request).find((r) => r.method === "POST");
    expect(await post?.json()).toEqual({ title: "Write copy", columnId: "todo" });
    await vi.waitFor(() => expect(screen.getByRole("textbox", { name: "New task in To do" })).toHaveValue(""));
  });
});
