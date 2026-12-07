// Rows the projects service reads, shared by its tests (projects.service and projectSettings).
export const joinedAt = new Date("2026-11-01T09:00:00Z");
export const owner = { role: "OWNER", pinnedAt: null, lastOpenedAt: null, joinedAt } as const;
export const member = { ...owner, role: "MEMBER" } as const;

export const column = (
  id: string,
  name: string,
  position: number,
  isDone: boolean,
  tasks: number,
  creator: string
) => ({
  id,
  name,
  position,
  isDone,
  createdAt: joinedAt,
  createdBy: { id: creator, name: creator === "u1" ? "Ada" : "Sam" },
  _count: { tasks },
});

/** What loadDetail reads: the project, its columns, its members and my membership. */
export function detailRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "p1",
    name: "Website relaunch",
    description: null,
    colour: "vermilion",
    memberTakeLimit: 5,
    createdAt: joinedAt,
    updatedAt: joinedAt,
    columns: [
      column("c1", "To do", 1000, false, 2, "u1"),
      column("c2", "Sam's", 2000, false, 0, "u2"),
      column("c3", "Done", 3000, true, 1, "u1"),
    ],
    members: [
      { ...owner, columnOrder: null, user: { id: "u1", name: "Ada", image: null } },
      { ...member, columnOrder: ["c3", "c1"], user: { id: "u2", name: "Sam", image: null } },
    ],
    ...overrides,
  };
}
