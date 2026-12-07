import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { toast } from "@/components/ui/toast/toast";
import { projectDetail } from "@/test/projectFixtures";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { MembersAddTasksSwitch } from "./membersAddTasksSwitch";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

beforeEach(() => vi.mocked(toast).mockClear());

describe("MembersAddTasksSwitch", () => {
  it("the owner turns it off: sends the change and confirms", async () => {
    const fetchMock = mockFetch(() => jsonResponse(200, projectDetail({ membersCanAddTasks: false })));
    renderWithStore(<MembersAddTasksSwitch project={{ id: "p1", membersCanAddTasks: true }} mayEdit />);

    const toggle = screen.getByRole("switch", { name: "Members can add tasks" });
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByText("When off, members can't create tasks. They can still take tasks from the pool.")
    ).toBeInTheDocument();
    await userEvent.click(toggle);

    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith({ type: "success", message: "Task settings saved" }));
    const patch = fetchMock.mock.calls.map(([r]) => r as Request).find((r) => r.method === "PATCH");
    expect(new URL(patch!.url).pathname).toBe("/api/projects/p1");
    expect(await patch!.json()).toEqual({ membersCanAddTasks: false });
  });

  it("everyone else reads the setting, with no switch", () => {
    renderWithStore(<MembersAddTasksSwitch project={{ id: "p1", membersCanAddTasks: false }} mayEdit={false} />);
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.getByText(/Members can't add tasks/)).toBeInTheDocument();
  });
});
