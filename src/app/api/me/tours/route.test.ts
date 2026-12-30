// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { jsonRequest, segment, signInAs } from "@/test/routeTestHelpers";
import { DELETE, POST } from "./route";

vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/server/account/account.service", () => ({ markTourSeen: vi.fn(), resetTours: vi.fn() }));
const { markTourSeen, resetTours } = await import("@/server/account/account.service");

const me = {
  id: "u1",
  name: "Ada",
  email: "ada@team.dev",
  image: null,
  hasPassword: true,
  emailVerified: true,
  toursSeen: ["board" as const],
};

beforeEach(() => {
  vi.clearAllMocks();
  signInAs("u1");
});

describe("POST /api/me/tours", () => {
  it("marks the tour seen and answers with me", async () => {
    vi.mocked(markTourSeen).mockResolvedValue(me);

    const response = await POST(jsonRequest("/api/me/tours", "POST", { tour: "board" }), segment());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(me);
    expect(markTourSeen).toHaveBeenCalledWith("u1", "board");
  });

  it("refuses a tour that doesn't exist", async () => {
    const response = await POST(jsonRequest("/api/me/tours", "POST", { tour: "everything" }), segment());

    expect(response.status).toBe(400);
    expect(markTourSeen).not.toHaveBeenCalled();
  });

  it("answers 401 when signed out", async () => {
    signInAs(null);

    const response = await POST(jsonRequest("/api/me/tours", "POST", { tour: "board" }), segment());

    expect(response.status).toBe(401);
  });
});

describe("DELETE /api/me/tours", () => {
  it("clears the seen tours and answers with me", async () => {
    vi.mocked(resetTours).mockResolvedValue({ ...me, toursSeen: [] });

    const response = await DELETE(jsonRequest("/api/me/tours", "DELETE"), segment());

    expect(response.status).toBe(200);
    expect((await response.json()).toursSeen).toEqual([]);
    expect(resetTours).toHaveBeenCalledWith("u1");
  });
});
