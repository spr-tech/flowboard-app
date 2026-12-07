import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProjectTile } from "./projectTile";

describe("ProjectTile", () => {
  it("shows a leading emoji or flag whole, not half of it (QA1 B5)", () => {
    const { container, rerender } = render(<ProjectTile name="😀 emoji project" colour="vermilion" />);
    expect(container.textContent).toBe("😀");

    rerender(<ProjectTile name="🇳🇬 Lagos office" colour="vermilion" />);
    expect(container.textContent).toBe("🇳🇬");
  });

  it("shows the first letter in capitals otherwise", () => {
    const { container } = render(<ProjectTile name="website relaunch" colour="vermilion" />);
    expect(container.textContent).toBe("W");
  });
});
