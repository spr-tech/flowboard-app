import { describe, expect, it } from "vitest";

import { isTourName, TOUR_NAMES } from "./tourNames";

describe("tour names", () => {
  it("lists the four tours", () => {
    expect(TOUR_NAMES).toEqual(["dashboard", "board", "task", "projectSettings"]);
  });

  it("tells a tour name from any other text", () => {
    expect(isTourName("board")).toBe(true);
    expect(isTourName("removed-tour")).toBe(false);
  });
});
