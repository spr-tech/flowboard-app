// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { siteVerification } from "./siteVerification";

afterEach(() => vi.unstubAllEnvs());

describe("siteVerification", () => {
  it("gives Google's code when it is set", () => {
    vi.stubEnv("GOOGLE_SITE_VERIFICATION", " abc123 ");
    expect(siteVerification()).toEqual({ google: "abc123" });
  });

  it("gives nothing when it is missing or blank", () => {
    vi.stubEnv("GOOGLE_SITE_VERIFICATION", "");
    expect(siteVerification()).toBeUndefined();
    vi.stubEnv("GOOGLE_SITE_VERIFICATION", "   ");
    expect(siteVerification()).toBeUndefined();
  });
});
