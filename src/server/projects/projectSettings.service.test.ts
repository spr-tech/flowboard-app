// @vitest-environment node
// Project settings: update, delete and leave (projects.service.ts).
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prismaMock, resetPrismaMock } from "@/test/prismaMock";
import { detailRow, member, owner } from "@/test/projectRows";
import { deleteProject, leaveProject, updateProject } from "./projects.service";

vi.mock("@/server/lib/prisma", async () => (await import("@/test/prismaMock")).prismaModule());

beforeEach(() => {
  resetPrismaMock();
  prismaMock.task.findMany.mockResolvedValue([]);
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

describe("updateProject", () => {
  beforeEach(() => {
    prismaMock.project.findUniqueOrThrow.mockResolvedValue({
      name: "Old name",
      colour: "vermilion",
      description: null,
      memberTakeLimit: 5,
      membersCanAddTasks: true,
    } as never);
    prismaMock.project.findUnique.mockResolvedValue(detailRow() as never);
  });

  it('turns "Members can add tasks" off with its own activity row, and writes nothing when unchanged', async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    await updateProject("u1", "p1", { membersCanAddTasks: false });
    expect(prismaMock.project.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { membersCanAddTasks: false },
    });
    expect(prismaMock.activity.create).toHaveBeenCalledWith({
      data: { projectId: "p1", actorId: "u1", action: "project.members_can_add_tasks_changed", meta: { to: false } },
    });

    prismaMock.project.update.mockClear();
    prismaMock.activity.create.mockClear();
    await updateProject("u1", "p1", { membersCanAddTasks: true });
    expect(prismaMock.project.update).not.toHaveBeenCalled();
    expect(prismaMock.activity.create).not.toHaveBeenCalled();
  });

  it('refuses "Members can add tasks" to anyone but the owner', async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue({ ...owner, role: "MEMBER" } as never);
    await expect(updateProject("u2", "p1", { membersCanAddTasks: false })).rejects.toMatchObject({ status: 403 });
    expect(prismaMock.project.update).not.toHaveBeenCalled();
  });

  it("changes the take limit with a project.take_limit_changed row (owner only)", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    await updateProject("u1", "p1", { memberTakeLimit: 8 });

    expect(prismaMock.project.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { memberTakeLimit: 8 } });
    expect(prismaMock.activity.create).toHaveBeenCalledWith({
      data: { projectId: "p1", actorId: "u1", action: "project.take_limit_changed", meta: { from: 5, to: 8 } },
    });
  });

  it("refuses settings to a manager with every switch on (403 OWNER_ONLY)", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue({
      ...owner,
      role: "MANAGER",
      permissions: {
        createAndAssign: true,
        editAnyTask: true,
        moveAnyTask: true,
        teamOrder: true,
        manageColumns: true,
        deleteAnyTask: true,
        deleteColumns: true,
        inviteMembers: true,
        removeMembers: true,
      },
    } as never);

    await expect(updateProject("u1", "p1", { memberTakeLimit: 8 })).rejects.toMatchObject({
      status: 403,
      code: "OWNER_ONLY",
    });
    expect(prismaMock.project.update).not.toHaveBeenCalled();
  });

  it("lets the owner rename and recolour, with the before and after in the Activity row", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    await updateProject("u1", "p1", { name: "New name", colour: "plum" });

    expect(prismaMock.project.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: { name: "New name", colour: "plum" },
    });
    expect(prismaMock.activity.create).toHaveBeenCalledWith({
      data: {
        projectId: "p1",
        actorId: "u1",
        action: "project.updated",
        meta: { from: { name: "Old name", colour: "vermilion" }, to: { name: "New name", colour: "plum" } },
      },
    });
  });

  it("writes nothing when nothing actually changed", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    await updateProject("u1", "p1", { name: "Old name" });

    expect(prismaMock.project.update).not.toHaveBeenCalled();
    expect(prismaMock.activity.create).not.toHaveBeenCalled();
  });

  it("adds, changes and clears the description, with it in the before and after", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    await updateProject("u1", "p1", { description: "For the launch" });

    expect(prismaMock.project.update.mock.calls[0][0].data).toEqual({ description: "For the launch" });
    expect(prismaMock.activity.create.mock.calls[0][0].data).toMatchObject({
      action: "project.updated",
      meta: { from: { description: null }, to: { description: "For the launch" } },
    });
  });

  it("answers 403 to a member and 404 to a non-member", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValueOnce(member as never).mockResolvedValueOnce(null);

    await expect(updateProject("u2", "p1", { name: "Mine now" })).rejects.toMatchObject({
      status: 403,
      code: "OWNER_ONLY",
    });
    await expect(updateProject("u3", "p1", { name: "Mine now" })).rejects.toMatchObject({ status: 404 });
    expect(prismaMock.project.update).not.toHaveBeenCalled();
  });
});

describe("deleteProject", () => {
  beforeEach(() => {
    prismaMock.project.findUniqueOrThrow.mockResolvedValue({ name: "Website relaunch" } as never);
  });

  it("refuses a name that isn't exactly the project's, with a field message", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    await expect(deleteProject("u1", "p1", "website relaunch")).rejects.toMatchObject({
      status: 400,
      code: "NAME_MISMATCH",
      fields: { name: expect.any(String) },
    });
    expect(prismaMock.project.delete).not.toHaveBeenCalled();
  });

  it("deletes with the exact name", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    expect(await deleteProject("u1", "p1", "Website relaunch")).toEqual({ id: "p1" });
    expect(prismaMock.project.delete).toHaveBeenCalledWith({ where: { id: "p1" } });
  });

  it("answers 403 to a member, even with the right name", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(member as never);

    await expect(deleteProject("u2", "p1", "Website relaunch")).rejects.toMatchObject({ status: 403 });
    expect(prismaMock.project.delete).not.toHaveBeenCalled();
  });
});

describe("leaveProject", () => {
  it("unassigns my tasks, records the leave and removes my membership, in one transaction", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(member as never);
    prismaMock.task.updateMany.mockResolvedValue({ count: 3 });

    expect(await leaveProject("u2", "p1")).toEqual({ projectId: "p1", unassignedTaskCount: 3 });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.task.updateMany).toHaveBeenCalledWith({
      where: { projectId: "p1", assigneeId: "u2" },
      data: { assigneeId: null },
    });
    expect(prismaMock.activity.create).toHaveBeenCalledWith({
      data: { projectId: "p1", actorId: "u2", action: "member.left", meta: { unassignedTaskCount: 3 } },
    });
    expect(prismaMock.projectMember.delete).toHaveBeenCalledWith({
      where: { userId_projectId: { userId: "u2", projectId: "p1" } },
    });
  });

  it("won't let the owner leave", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(owner as never);

    await expect(leaveProject("u1", "p1")).rejects.toMatchObject({ status: 403, code: "OWNER_CANNOT_LEAVE" });
    expect(prismaMock.projectMember.delete).not.toHaveBeenCalled();
  });

  it("answers 404 to a non-member", async () => {
    prismaMock.projectMember.findUnique.mockResolvedValue(null);

    await expect(leaveProject("u3", "p1")).rejects.toMatchObject({ status: 404 });
  });
});
