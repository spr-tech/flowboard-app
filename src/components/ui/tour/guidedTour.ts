"use client";

// A guided tour: popups that point at parts of the screen, one after another, with Back, Next, a
// step counter and a close (×) button that skips the rest. Built on driver.js. Generic: it knows
// nothing about Flowboard's screens; the tours themselves live in content/onboarding.
import { driver, type Driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { useEffect, useRef } from "react";

import "./guidedTour.css";

export type TourStep = {
  /** A CSS selector for the element to point at. Without one, the popup sits in the middle. */
  element?: string;
  title: string;
  description: string;
  /** Which side of the element the popup goes; driver.js picks one when it's left out. */
  side?: "top" | "right" | "bottom" | "left";
};

type UseGuidedTourOptions = {
  steps: TourStep[];
  /** False: do nothing (already seen, or the data isn't ready yet). */
  enabled: boolean;
  /** Called once when the person finishes the tour, skips it or presses Escape. */
  onDone: () => void;
  /**
   * The tour's elements are inside an open dialog (the task drawer). Otherwise the tour waits
   * while any dialog is open, so it never starts behind one.
   */
  insideDialog?: boolean;
  /** Wait this long before the first try, so the page has settled (fonts, animations). */
  delayMs?: number;
};

const POPOVER_CLASS = "guided-tour";
const RETRY_MS = 500;

/** True when the element takes up space on screen: not display:none, not inside a hidden parent. */
function isShown(element: Element) {
  return element.getClientRects().length > 0;
}

/**
 * The steps that can show right now. A step whose element is missing or hidden (a button this
 * person's role doesn't have, a sidebar hidden on phones) is left out. Steps without an element
 * always stay.
 */
export function shownSteps(steps: TourStep[], root: ParentNode = document): TourStep[] {
  return steps.filter((step) => {
    if (!step.element) return true;
    const element = root.querySelector(step.element);
    return element !== null && isShown(element);
  });
}

/** True while a tour is on screen. */
export function isTourRunning() {
  return typeof document !== "undefined" && document.body.classList.contains("driver-active");
}

/**
 * True when an event happened on a tour's popup or its dimmed overlay. Dialogs use this so a click
 * on "Next" doesn't count as a click outside them, which would close them.
 */
export function isInsideTour(target: EventTarget | null) {
  return target instanceof Element && target.closest(".driver-popover, .driver-overlay") !== null;
}

function toDriveStep(step: TourStep): DriveStep {
  return {
    element: step.element,
    popover: { title: step.title, description: step.description, side: step.side },
  };
}

/**
 * Starts the tour once `enabled` is true, the page has settled and no other dialog or tour is on
 * screen. Finishing, skipping (×) and Escape all call onDone. Leaving the screen mid-tour closes it
 * without calling onDone, so it plays again next time.
 */
export function useGuidedTour({ steps, enabled, onDone, insideDialog = false, delayMs = 700 }: UseGuidedTourOptions) {
  const onDoneRef = useRef(onDone);
  const stepsRef = useRef(steps);
  useEffect(() => {
    onDoneRef.current = onDone;
    stepsRef.current = steps;
  });

  useEffect(() => {
    if (!enabled) return;
    let tour: Driver | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tryStart = () => {
      const blocked = isTourRunning() || (!insideDialog && document.querySelector('[role="dialog"]') !== null);
      const steps = blocked ? [] : shownSteps(stepsRef.current);
      if (steps.length === 0) {
        // Something's in the way, or nothing to point at yet: look again shortly.
        timer = setTimeout(tryStart, RETRY_MS);
        return;
      }
      tour = driver({
        steps: steps.map(toDriveStep),
        showProgress: steps.length > 1,
        progressText: "{{current}} of {{total}}",
        nextBtnText: "Next",
        prevBtnText: "Back",
        doneBtnText: "Done",
        closeBtnLabel: "Skip tour",
        popoverClass: POPOVER_CLASS,
        // A stray click on the dimmed page does nothing; × and Escape skip.
        overlayClickBehavior: () => undefined,
        stagePadding: 6,
        stageRadius: 12,
        smoothScroll: true,
        disableActiveInteraction: true,
        onDestroyed: (_element, _step, { reason }) => {
          tour = null;
          // "api" is this hook closing it because the screen went away: not seen yet.
          if (reason !== "api") onDoneRef.current();
        },
      });
      tour.drive();
    };

    timer = setTimeout(tryStart, delayMs);
    return () => {
      clearTimeout(timer);
      tour?.destroy();
    };
  }, [enabled, insideDialog, delayMs]);
}
