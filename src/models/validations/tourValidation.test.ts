import { describe, expect, it } from "vitest";

import { markTourSeenSchema } from "./tourValidation";

describe("markTourSeenSchema", () => {
  it("accepts every tour name", () => {
    for (const tour of ["dashboard", "board", "task", "projectSettings"]) {
      expect(markTourSeenSchema.safeParse({ tour }).success).toBe(true);
    }
  });

  it("refuses an unknown or missing tour", () => {
    expect(markTourSeenSchema.safeParse({ tour: "everything" }).success).toBe(false);
    expect(markTourSeenSchema.safeParse({}).success).toBe(false);
  });
});
