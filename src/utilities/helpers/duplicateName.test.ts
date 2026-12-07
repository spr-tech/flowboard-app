import { describe, expect, it } from "vitest";

import { duplicateName } from "./duplicateName";

describe("duplicateName", () => {
  it("finds an existing name, ignoring case and extra spaces", () => {
    expect(duplicateName("  done ", ["To do", "Done"])).toBe("Done");
    expect(duplicateName("to   do", ["To do", "Done"])).toBe("To do");
  });

  it("is null for a new or empty name", () => {
    expect(duplicateName("Review", ["To do", "Done"])).toBeNull();
    expect(duplicateName("   ", ["To do"])).toBeNull();
  });
});
