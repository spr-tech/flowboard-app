// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { prismaMock, resetPrismaMock } from "@/test/prismaMock";
import { purgeDeletedTasks } from "./taskPurge.service";

vi.mock("@/server/lib/prisma", async () => (await import("@/test/prismaMock")).prismaModule());

beforeEach(() => resetPrismaMock());

describe("purgeDeletedTasks", () => {
  it("erases only tasks deleted more than 24 hours ago, and says how many", async () => {
    prismaMock.task.deleteMany.mockResolvedValue({ count: 3 });
    const now = new Date("2026-12-07T03:00:00Z");

    expect(await purgeDeletedTasks(now)).toEqual({ purged: 3 });
    expect(prismaMock.task.deleteMany).toHaveBeenCalledWith({
      where: { deletedAt: { lt: new Date("2026-12-06T03:00:00Z") } },
    });
  });
});
