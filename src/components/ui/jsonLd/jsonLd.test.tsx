import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { JsonLd } from "./jsonLd";

describe("JsonLd", () => {
  it("writes the data as a JSON-LD script", () => {
    const { container } = render(<JsonLd data={{ "@type": "Thing", name: "Flowboard" }} />);
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(script?.textContent ?? "")).toEqual({ "@type": "Thing", name: "Flowboard" });
  });

  it("never writes a raw < into the script, and the value still reads back the same", () => {
    const { container } = render(<JsonLd data={{ name: "</script><b>hi</b>" }} />);
    const script = container.querySelector("script");
    expect(script?.innerHTML).not.toContain("<");
    expect(JSON.parse(script?.textContent ?? "")).toEqual({ name: "</script><b>hi</b>" });
  });
});
