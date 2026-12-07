// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { purgeDeletedTasks } from "@/server/tasks/taskPurge.service";
import { segment } from "@/test/routeTestHelpers";
import { GET } from "./route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/server/tasks/taskPurge.service", () => ({ purgeDeletedTasks: vi.fn() }));

const call = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/cron/purge-deleted-tasks", {
      headers: authorization ? { authorization } : {},
    }),
    segment({})
  );

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "test-cron-secret");
  vi.mocked(purgeDeletedTasks).mockResolvedValue({ purged: 2 });
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/cron/purge-deleted-tasks", () => {
  it("runs the clean-up with the right secret", async () => {
    const response = await call("Bearer test-cron-secret");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ purged: 2 });
  });

  it("refuses a call without the secret, or with a wrong one (401), and erases nothing", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer nope")).status).toBe(401);
    expect(purgeDeletedTasks).not.toHaveBeenCalled();
  });

  it("refuses everything while CRON_SECRET isn't set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(401);
    expect(purgeDeletedTasks).not.toHaveBeenCalled();
  });
});
