import { act, renderHook } from "@testing-library/react";
import type { Config } from "driver.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isInsideTour, shownSteps, useGuidedTour, type TourStep } from "./guidedTour";

const drive = vi.fn();
const destroy = vi.fn();
let config: Config | undefined;
vi.mock("driver.js", () => ({
  driver: (options: Config) => {
    config = options;
    return { drive, destroy };
  },
}));

/** jsdom lays nothing out, so "on screen" is faked: an element with one client rect is shown. */
function addElement(name: string, { shown = true } = {}) {
  const element = document.createElement("div");
  element.dataset.tour = name;
  if (shown) element.getClientRects = () => [{}] as unknown as DOMRectList;
  document.body.append(element);
  return element;
}

const steps: TourStep[] = [
  { title: "Welcome", description: "Hello" },
  { element: '[data-tour="here"]', title: "Here", description: "On screen" },
  { element: '[data-tour="hidden"]', title: "Hidden", description: "display:none on this screen" },
  { element: '[data-tour="missing"]', title: "Missing", description: "Not on the page" },
];

const fireDestroyed = (reason: "done" | "close" | "escape" | "api") =>
  act(() => config?.onDestroyed?.(undefined, {}, { reason } as never));

beforeEach(() => {
  vi.useFakeTimers();
  config = undefined;
  drive.mockClear();
  destroy.mockClear();
  addElement("here");
  addElement("hidden", { shown: false });
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("shownSteps", () => {
  it("keeps centred steps and steps whose element is on screen, and drops the rest", () => {
    expect(shownSteps(steps).map((step) => step.title)).toEqual(["Welcome", "Here"]);
  });
});

describe("isInsideTour", () => {
  it("is true for the tour's popup and overlay, false elsewhere", () => {
    const popover = document.createElement("div");
    popover.className = "driver-popover";
    const button = document.createElement("button");
    popover.append(button);
    document.body.append(popover);

    expect(isInsideTour(button)).toBe(true);
    expect(isInsideTour(document.querySelector('[data-tour="here"]'))).toBe(false);
    expect(isInsideTour(null)).toBe(false);
  });
});

describe("useGuidedTour", () => {
  it("starts after the delay with only the steps that can show", () => {
    renderHook(() => useGuidedTour({ steps, enabled: true, onDone: vi.fn() }));
    expect(drive).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(700));

    expect(drive).toHaveBeenCalledOnce();
    expect(config?.steps?.map((step) => step.popover?.title)).toEqual(["Welcome", "Here"]);
    expect(config?.closeBtnLabel).toBe("Skip tour");
  });

  it("does nothing while not enabled", () => {
    renderHook(() => useGuidedTour({ steps, enabled: false, onDone: vi.fn() }));
    act(() => vi.advanceTimersByTime(5000));

    expect(drive).not.toHaveBeenCalled();
  });

  it("waits while a dialog is open, then starts once it closes", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.append(dialog);
    renderHook(() => useGuidedTour({ steps, enabled: true, onDone: vi.fn() }));

    act(() => vi.advanceTimersByTime(2000));
    expect(drive).not.toHaveBeenCalled();

    dialog.remove();
    act(() => vi.advanceTimersByTime(500));
    expect(drive).toHaveBeenCalledOnce();
  });

  it("starts inside an open dialog when told the tour lives there", () => {
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    document.body.append(dialog);
    renderHook(() => useGuidedTour({ steps, enabled: true, onDone: vi.fn(), insideDialog: true }));

    act(() => vi.advanceTimersByTime(700));
    expect(drive).toHaveBeenCalledOnce();
  });

  it.each(["done", "close", "escape"] as const)("calls onDone when the tour ends by %s", (reason) => {
    const onDone = vi.fn();
    renderHook(() => useGuidedTour({ steps, enabled: true, onDone }));
    act(() => vi.advanceTimersByTime(700));

    fireDestroyed(reason);

    expect(onDone).toHaveBeenCalledOnce();
  });

  it("closes the tour without calling onDone when the screen goes away", () => {
    const onDone = vi.fn();
    const { unmount } = renderHook(() => useGuidedTour({ steps, enabled: true, onDone }));
    act(() => vi.advanceTimersByTime(700));

    unmount();
    expect(destroy).toHaveBeenCalledOnce();
    fireDestroyed("api");

    expect(onDone).not.toHaveBeenCalled();
  });
});
