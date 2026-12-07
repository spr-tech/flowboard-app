import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { projectDetail } from "@/test/projectFixtures";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { TaskNotes } from "./taskNotes";

const note = {
  id: "n1",
  taskId: "a",
  body: "Checked on staging",
  createdAt: "2026-11-20T14:05:00.000Z",
  author: { id: "demo", name: "Demo Owner", image: null },
};

function renderNotes() {
  const fetchMock = mockFetch((request) =>
    request.method === "DELETE" ? jsonResponse(200, { id: "n1" }) : jsonResponse(200, [note])
  );
  renderWithStore(<TaskNotes project={projectDetail()} taskId="a" meId="demo" />);
  const deletes = () => fetchMock.mock.calls.filter(([r]) => (r as Request).method === "DELETE").length;
  return { deletes };
}

describe("TaskNotes", () => {
  it("asks before deleting a note, and Cancel keeps it", async () => {
    const { deletes } = renderNotes();
    await userEvent.click(await screen.findByRole("button", { name: "Delete note from Demo Owner" }));

    expect(screen.getByRole("dialog", { name: "Delete this note?" })).toBeInTheDocument();
    expect(screen.getByText("This can't be undone.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(deletes()).toBe(0);
  });

  it("deletes the note once Delete is confirmed", async () => {
    const { deletes } = renderNotes();
    await userEvent.click(await screen.findByRole("button", { name: "Delete note from Demo Owner" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    await vi.waitFor(() => expect(deletes()).toBe(1));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});
