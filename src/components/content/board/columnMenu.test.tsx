import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ColumnRights } from "@/utilities/helpers/projectPermissions";
import { ColumnMenu } from "./columnMenu";

const all: ColumnRights = { rename: true, reorderTeam: true, setDone: true, delete: true };
const none: ColumnRights = { rename: false, reorderTeam: false, setDone: false, delete: false };

function openMenu(props: Partial<Parameters<typeof ColumnMenu>[0]> = {}) {
  const handlers = { onRename: vi.fn(), onSetDone: vi.fn(), onDelete: vi.fn() };
  render(
    <ColumnMenu
      columnName="In progress"
      addedBy="Sam Rivera"
      addedAt="2026-11-20T10:00:00.000Z"
      isDone={false}
      isLastColumn={false}
      rights={all}
      {...handlers}
      {...props}
    />
  );
  return {
    handlers,
    open: () => userEvent.click(screen.getByRole("button", { name: "Column options for In progress" })),
  };
}

describe("ColumnMenu", () => {
  it("offers Rename, Set as done column and Delete column to the owner", async () => {
    const { handlers, open } = openMenu();
    await open();

    expect(screen.getByRole("menuitem", { name: "Rename" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Delete column" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: "Set as done column" }));
    expect(handlers.onSetDone).toHaveBeenCalled();
  });

  it("a manager with manageColumns only: Rename, never Set as done", async () => {
    const { open } = openMenu({ rights: { ...none, rename: true, reorderTeam: true } });
    await open();

    expect(screen.getByText("Added by Sam Rivera · 20 Nov 2026")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Rename" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Set as done column" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Delete column" })).not.toBeInTheDocument();
  });

  it("gives a member nothing but the label", async () => {
    const { open } = openMenu({ rights: none });
    await open();

    expect(screen.getByText(/Added by Sam Rivera/)).toBeInTheDocument();
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
  });

  it("leaves out Set as done on the done column", async () => {
    const { open } = openMenu({ isDone: true });
    await open();

    expect(screen.getByRole("menuitem", { name: "Rename" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Set as done column" })).not.toBeInTheDocument();
  });

  it("explains instead of offering Delete on the last column", async () => {
    const { open } = openMenu({ isLastColumn: true });
    await open();

    expect(screen.queryByRole("menuitem", { name: "Delete column" })).not.toBeInTheDocument();
    expect(screen.getByText("A board needs at least one column.")).toBeInTheDocument();
  });
  it("shows a manager Delete disabled on the done column, with the reason", async () => {
    const { handlers, open } = openMenu({
      isDone: true,
      rights: { ...all, setDone: false, deleteBlocked: "Only the owner can delete the done column." },
    });
    await open();

    const item = screen.getByRole("menuitem", { name: "Delete column" });
    expect(item).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("Only the owner can delete the done column.")).toBeInTheDocument();
    await userEvent.click(item);
    expect(handlers.onDelete).not.toHaveBeenCalled();
  });
});
