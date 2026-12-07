import { describe, expect, it } from "vitest";

import { boardMembership } from "@/test/projectFixtures";
import { DEFAULT_MANAGER_PERMISSIONS } from "./permissions";
import { columnRights } from "./projectPermissions";

const owner = { me: boardMembership({ role: "OWNER" }) };
const manager = (deleteColumns: boolean) => ({
  me: boardMembership({ role: "MANAGER", permissions: { ...DEFAULT_MANAGER_PERMISSIONS, deleteColumns } }),
});

describe("columnRights", () => {
  it("lets the owner delete any column, the done column included", () => {
    expect(columnRights(owner, "demo", { isDone: true })).toMatchObject({ delete: true, deleteBlocked: null });
  });

  it("shows a manager with Delete columns the done column's Delete, blocked with the reason", () => {
    expect(columnRights(manager(true), "kim", { isDone: true })).toMatchObject({
      delete: true,
      deleteBlocked: "Only the owner can delete the done column.",
    });
    expect(columnRights(manager(true), "kim", { isDone: false })).toMatchObject({ delete: true, deleteBlocked: null });
  });

  it("gives a manager without Delete columns no Delete at all", () => {
    expect(columnRights(manager(false), "kim", { isDone: false }).delete).toBe(false);
  });
});
