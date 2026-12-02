// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { bulkCreateTasks } from "@/server/tasks/bulkTasks.service";
import { jsonRequest, segment, signInAs } from "@/test/routeTestHelpers";
import { POST } from "./route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/server/tasks/bulkTasks.service", () => ({ bulkCreateTasks: vi.fn() }));

const path = "/api/projects/p1/tasks/bulk";
const params = segment({ projectId: "p1" });
const tasks = (n: number) => Array.from({ length: n }, (_, i) => ({ title: `Task ${i}`, columnId: "c1" }));

beforeEach(() => {
  vi.mocked(bulkCreateTasks).mockReset();
  signInAs("u2");
});

describe("POST /api/projects/:projectId/tasks/bulk", () => {
  it("creates the tasks (201) with trimmed titles", async () => {
    vi.mocked(bulkCreateTasks).mockResolvedValue({ tasks: [] });

    const body = { tasks: [{ title: "  Fix login ", columnId: "c1", priority: "HIGH" }] };
    const response = await POST(jsonRequest(path, "POST", body), params);

    expect(response.status).toBe(201);
    expect(bulkCreateTasks).toHaveBeenCalledWith("u2", "p1", [
      { title: "Fix login", columnId: "c1", priority: "HIGH" },
    ]);
  });

  it.each([
    ["no tasks", { tasks: [] }],
    ["51 tasks", { tasks: tasks(51) }],
    ["a 201-character title", { tasks: [{ title: "a".repeat(201), columnId: "c1" }] }],
    ["a spaces-only title", { tasks: [{ title: "   ", columnId: "c1" }] }],
    ["a position", { tasks: [{ title: "A", columnId: "c1", position: 1 }] }],
  ])("refuses %s with 400 and never calls the service", async (_, body) => {
    const response = await POST(jsonRequest(path, "POST", body), params);

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBeDefined();
    expect(bulkCreateTasks).not.toHaveBeenCalled();
  });

  it("points a bad title at its task", async () => {
    const body = {
      tasks: [
        { title: "A", columnId: "c1" },
        { title: " ", columnId: "c1" },
      ],
    };
    const response = await POST(jsonRequest(path, "POST", body), params);
    expect((await response.json()).error.fields).toHaveProperty(["tasks.1.title"]);
  });
});
