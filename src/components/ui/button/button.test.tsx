import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./button";

describe("Button", () => {
  it("is enabled and clickable by default", async () => {
    const onClick = vi.fn();
    render(<Button text="Save" onClick={onClick} />);

    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("isLoading disables it, marks it busy and ignores clicks", async () => {
    const onClick = vi.fn();
    render(<Button text="Save" onClick={onClick} isLoading />);
    const button = screen.getByRole("button", { name: "Save" });

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");

    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("isLoading swaps the start icon for a spinner", () => {
    render(<Button text="Save" isLoading startIcon={<svg data-testid="start-icon" />} />);

    expect(screen.queryByTestId("start-icon")).not.toBeInTheDocument();
    expect(screen.getByRole("button").querySelector(".animate-spin")).not.toBeNull();
  });

  it('defaults to type="button" so it never submits a form by accident', () => {
    render(<Button text="Save" />);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it.each([
    ["primary", "disabled:not-aria-busy:bg-disabled", "disabled:not-aria-busy:text-fg-on-disabled"],
    ["inverse", "disabled:not-aria-busy:bg-disabled", "disabled:not-aria-busy:text-fg-on-disabled"],
    ["highlight", "disabled:not-aria-busy:bg-disabled", "disabled:not-aria-busy:text-fg-on-disabled"],
    ["danger", "disabled:not-aria-busy:bg-disabled", "disabled:not-aria-busy:text-fg-on-disabled"],
    ["secondary", "disabled:not-aria-busy:bg-disabled-subtle", "disabled:not-aria-busy:text-fg-disabled-subtle"],
    ["outline", "disabled:not-aria-busy:bg-disabled-subtle", "disabled:not-aria-busy:text-fg-disabled-subtle"],
    ["ghost", "disabled:not-aria-busy:bg-transparent", "disabled:not-aria-busy:text-fg-disabled-ghost"],
  ] as const)(
    "a disabled %s button gets its muted colours, no opacity fade, and the not-allowed cursor",
    (variant, bg, text) => {
      render(<Button text="Save" variant={variant} disabled />);
      const button = screen.getByRole("button", { name: "Save" });

      expect(button).toBeDisabled();
      expect(button).toHaveClass(bg, text, "disabled:cursor-not-allowed");
      expect(button.className).not.toMatch(/opacity/);
    }
  );
});
