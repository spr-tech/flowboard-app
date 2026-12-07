import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { selectOpenDialog } from "@/stores/uiSlice";
import { DEFAULT_MANAGER_PERMISSIONS } from "@/utilities/helpers/permissions";
import { boardMembership, projectDetail } from "@/test/projectFixtures";
import { renderWithStore } from "@/test/renderWithStore";
import { BoardHeader } from "./boardHeader";

const as = (me: Parameters<typeof boardMembership>[0]) => projectDetail({ me: boardMembership(me) });
const bulkButton = () => screen.queryByRole("button", { name: "Add tasks in bulk" });

describe("BoardHeader: Add tasks in bulk", () => {
  it("shows for the owner and opens the dialog", async () => {
    const { store } = renderWithStore(<BoardHeader project={as({ role: "OWNER" })} />);
    await userEvent.click(bulkButton() as HTMLElement);
    expect(selectOpenDialog(store.getState())).toEqual({ kind: "bulkTasks" });
  });

  it("shows for a manager with Create and assign, not one without", () => {
    const { unmount } = renderWithStore(
      <BoardHeader project={as({ role: "MANAGER", permissions: DEFAULT_MANAGER_PERMISSIONS })} />
    );
    expect(bulkButton()).toBeInTheDocument();
    unmount();

    renderWithStore(
      <BoardHeader
        project={as({ role: "MANAGER", permissions: { ...DEFAULT_MANAGER_PERMISSIONS, createAndAssign: false } })}
      />
    );
    expect(bulkButton()).not.toBeInTheDocument();
  });

  it("is hidden for members", () => {
    renderWithStore(<BoardHeader project={as({ role: "MEMBER" })} />);
    expect(bulkButton()).not.toBeInTheDocument();
  });
});
