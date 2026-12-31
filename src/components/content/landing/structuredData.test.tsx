import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StructuredData } from "./structuredData";

afterEach(() => vi.unstubAllEnvs());

const scripts = (container: HTMLElement) =>
  [...container.querySelectorAll('script[type="application/ld+json"]')].map((script) =>
    JSON.parse(script.textContent ?? "")
  );

describe("StructuredData", () => {
  it("describes Flowboard as a free web SoftwareApplication", () => {
    const { container } = render(<StructuredData />);
    expect(scripts(container)[0]).toMatchObject({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Flowboard",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      offers: { "@type": "Offer", price: "0" },
    });
  });

  it("names the site Flowboard, at the site's own address", () => {
    vi.stubEnv("APP_URL", "https://flowboard.example");
    const { container } = render(<StructuredData />);
    expect(scripts(container)[1]).toEqual({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Flowboard",
      url: "https://flowboard.example/",
    });
  });
});
