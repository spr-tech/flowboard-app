import { describe, expect, it } from "vitest";

import { createdLine } from "./createdLine";

const members = [
  { id: "demo", name: "Alex Morgan" },
  { id: "sam", name: "Sam Rivera" },
  { id: "nameless", name: null },
];

describe("createdLine", () => {
  // 03:00 UTC on 8 Dec is still 7 Dec in New York (the test time zone): the viewer's day is used.
  const createdAt = "2026-12-08T03:00:00.000Z";

  it("names the creator", () => {
    expect(createdLine({ createdById: "sam", createdAt }, members, "demo")).toBe("Created by Sam Rivera on 7 Dec 2026");
  });

  it("says 'you' for my own task", () => {
    expect(createdLine({ createdById: "demo", createdAt }, members, "demo")).toBe("Created by you on 7 Dec 2026");
  });

  it("leaves the name out when the creator has left the project or has no name", () => {
    expect(createdLine({ createdById: "gone", createdAt }, members, "demo")).toBe("Created on 7 Dec 2026");
    expect(createdLine({ createdById: "nameless", createdAt }, members, "demo")).toBe("Created on 7 Dec 2026");
  });
});
