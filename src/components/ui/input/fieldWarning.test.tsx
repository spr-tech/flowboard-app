import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { stubReducedMotion } from "@/test/matchMedia";
import { FieldWarning } from "./fieldWarning";

afterEach(() => vi.unstubAllGlobals());

/** The span that grows and shrinks: the icon and the text together. */
const moving = () => screen.getByText("Careful").parentElement as HTMLElement;

describe("FieldWarning", () => {
  it("is announced politely, in the warning tone (not the error red), with a hidden warning icon", () => {
    render(<FieldWarning id="name-message" text="Careful" />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Careful");
    expect(status).toHaveAttribute("id", "name-message");
    expect(status).toHaveClass("text-warning");
    expect(status).not.toHaveClass("text-danger");
    const icon = status.querySelector("svg.lucide-triangle-alert");
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
    // Sized to the text.
    expect(icon).toHaveClass("size-[1em]");
  });

  it("plays the attention animation (once, from CSS) when it appears", () => {
    render(<FieldWarning text="Careful" />);
    expect(moving()).toHaveClass("animate-attention");
    expect(moving().querySelector("svg")).not.toBeNull();
  });

  it("stays still when reduced motion is asked for", () => {
    stubReducedMotion();
    render(<FieldWarning text="Careful" />);
    expect(moving()).not.toHaveClass("animate-attention");
  });

  it("takes a text size from the caller but keeps the warning tone", () => {
    render(<FieldWarning text="Careful" className="text-xs" />);
    expect(screen.getByRole("status")).toHaveClass("text-xs", "text-warning");
    expect(screen.getByRole("status")).not.toHaveClass("text-sm");
  });
});
