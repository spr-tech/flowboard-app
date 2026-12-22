import { describe, expect, it, vi } from "vitest";

import { useGuidedTour } from "@/components/ui/tour/guidedTour";
import type { MeResponse } from "@/models/responses/meResponses";
import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { PageTour } from "./pageTour";
import { TOURS } from "./tours";

vi.mock("@/components/ui/tour/guidedTour", () => ({ useGuidedTour: vi.fn() }));

const me = (toursSeen: MeResponse["toursSeen"]): MeResponse => ({
  id: "u1",
  name: "Ada",
  email: "ada@team.dev",
  image: null,
  hasPassword: true,
  emailVerified: true,
  toursSeen,
});

/** The options PageTour passed on its latest render. */
const lastOptions = () => vi.mocked(useGuidedTour).mock.lastCall?.[0];

describe("PageTour", () => {
  it("plays a tour this person hasn't seen, and saves it as seen when it ends", async () => {
    const fetchMock = mockFetch((request) =>
      request.method === "POST" ? jsonResponse(200, me(["board"])) : jsonResponse(200, me([]))
    );
    renderWithStore(<PageTour name="board" />);

    await vi.waitFor(() => expect(lastOptions()?.enabled).toBe(true));
    expect(lastOptions()?.steps).toBe(TOURS.board);

    lastOptions()?.onDone();

    await vi.waitFor(() => expect(lastOptions()?.enabled).toBe(false));
    const post = fetchMock.mock.calls.map(([r]) => r as Request).find((r) => r.method === "POST");
    expect(new URL(post!.url).pathname).toBe("/api/me/tours");
    expect(await post!.json()).toEqual({ tour: "board" });
  });

  it("doesn't play a tour already seen", async () => {
    const fetchMock = mockFetch(() => jsonResponse(200, me(["dashboard"])));
    renderWithStore(<PageTour name="dashboard" />);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await vi.waitFor(() => expect(lastOptions()?.steps).toBe(TOURS.dashboard));
    expect(lastOptions()?.enabled).toBe(false);
  });

  it("passes insideDialog for the task drawer's tour", async () => {
    mockFetch(() => jsonResponse(200, me([])));
    renderWithStore(<PageTour name="task" insideDialog />);

    await vi.waitFor(() => expect(lastOptions()?.enabled).toBe(true));
    expect(lastOptions()?.insideDialog).toBe(true);
  });
});
