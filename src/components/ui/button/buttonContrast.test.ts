// @vitest-environment node
// Disabled buttons must stay readable: every disabled text colour on its background is at least
// 4.5:1 (WCAG AA for normal text). Reads the real tokens from globals.css.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const css = readFileSync(fileURLToPath(new URL("../../../app/globals.css", import.meta.url)), "utf8");

/** A token's hex value, following var(--other) references. */
function hex(token: string): string {
  const match = css.match(new RegExp(`--${token}:\s*([^;]+);`));
  if (!match) throw new Error(`No --${token} in globals.css`);
  const value = match[1].trim();
  const ref = value.match(/^var\(--([a-z0-9-]+)\)$/);
  return ref ? hex(ref[1]) : value;
}

function luminance(colour: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(colour.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(hex(a)), luminance(hex(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("disabled button contrast", () => {
  it.each([
    ["filled (primary, inverse, highlight, danger)", "fg-on-disabled", "action-disabled"],
    ["lined (secondary, outline)", "fg-disabled-subtle", "action-disabled-subtle"],
    ["ghost on the page", "fg-disabled-ghost", "surface-page"],
    ["ghost on a card", "fg-disabled-ghost", "surface-card"],
    ["ghost on a sunken surface", "fg-disabled-ghost", "surface-sunken"],
  ])("%s is at least 4.5:1", (_, text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
  });
});
