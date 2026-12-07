// @vitest-environment node
import { describe, expect, it } from "vitest";

import { isCronAuthorised } from "./cronAuth";

describe("isCronAuthorised", () => {
  it("accepts exactly 'Bearer <secret>'", () => {
    expect(isCronAuthorised("Bearer s3cret", "s3cret")).toBe(true);
  });

  it("refuses a wrong, missing or bare secret", () => {
    expect(isCronAuthorised("Bearer wrong", "s3cret")).toBe(false);
    expect(isCronAuthorised(null, "s3cret")).toBe(false);
    expect(isCronAuthorised("s3cret", "s3cret")).toBe(false);
  });

  it("refuses everything while CRON_SECRET isn't set", () => {
    expect(isCronAuthorised("Bearer ", "")).toBe(false);
    expect(isCronAuthorised("Bearer undefined", undefined)).toBe(false);
  });
});
