"use client";

// A task I just created lights up on the board for a few seconds (src/stores/uiSlice.ts,
// justCreated), and the first new card is scrolled into view. Only for me, only now: nothing is
// stored, so a reload shows nothing.
import { useEffect, type RefObject } from "react";

import { useAppDispatch, useAppSelector } from "@/stores/hooks";
import { justCreatedCleared, justCreatedScrolled, selectIsJustCreated, selectShouldScrollTo } from "@/stores/uiSlice";
import { useReducedMotion } from "./useMediaQuery";

export const JUST_CREATED_MS = 3000;

/**
 * For one card: "fading" (the highlight fades out over 3s), "static" (reduced motion: a plain
 * highlight for 3s), or null. The 3s start when the card appears, so a bulk add's refetch doesn't
 * eat into them.
 */
export function useJustCreated(taskId: string, cardRef: RefObject<HTMLElement | null>) {
  const dispatch = useAppDispatch();
  const isJustCreated = useAppSelector((state) => selectIsJustCreated(state, taskId));
  const shouldScroll = useAppSelector((state) => selectShouldScrollTo(state, taskId));
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!shouldScroll) return;
    // jsdom has no scrollIntoView; real browsers all do.
    cardRef.current?.scrollIntoView?.({
      block: "nearest",
      inline: "nearest",
      behavior: reducedMotion ? "auto" : "smooth",
    });
    dispatch(justCreatedScrolled());
  }, [shouldScroll, reducedMotion, cardRef, dispatch]);

  useEffect(() => {
    if (!isJustCreated) return;
    const timer = setTimeout(() => dispatch(justCreatedCleared(taskId)), JUST_CREATED_MS);
    return () => clearTimeout(timer);
  }, [isJustCreated, taskId, dispatch]);

  if (!isJustCreated) return null;
  return reducedMotion ? ("static" as const) : ("fading" as const);
}
