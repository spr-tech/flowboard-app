import { describe, expect, it } from "vitest";

import { firstCharacter } from "./firstCharacter";

describe("firstCharacter", () => {
  it("keeps an emoji, a flag and a combined letter whole", () => {
    expect(firstCharacter("😀 emoji project")).toBe("😀");
    expect(firstCharacter("🇳🇬 Lagos office")).toBe("🇳🇬");
    expect(firstCharacter("👩‍💻 Dev team")).toBe("👩‍💻");
    expect(firstCharacter("e\u0301clair")).toBe("e\u0301");
  });

  it("gives the first letter of plain text, skipping leading spaces, and nothing for blank text", () => {
    expect(firstCharacter("  website")).toBe("w");
    expect(firstCharacter("   ")).toBe("");
  });
});
