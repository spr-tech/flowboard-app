// @vitest-environment node
import { describe, expect, it } from "vitest";

import { positionOrder } from "./positionOrder";

describe("positionOrder", () => {
  it("sorts by position, then createdAt, then id, in one direction", () => {
    expect(positionOrder()).toEqual([{ position: "asc" }, { createdAt: "asc" }, { id: "asc" }]);
    expect(positionOrder("desc")).toEqual([{ position: "desc" }, { createdAt: "desc" }, { id: "desc" }]);
  });
});
