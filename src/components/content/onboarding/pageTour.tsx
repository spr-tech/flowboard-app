"use client";

import { TOURS } from "@/components/content/onboarding/tours";
import { useGuidedTour } from "@/components/ui/tour/guidedTour";
import { useMarkTourSeenMutation, useMe } from "@/services/accountService";
import type { TourName } from "@/utilities/enums/tourNames";

type PageTourProps = {
  name: TourName;
  /** The tour's elements are inside an open dialog (the task drawer). */
  insideDialog?: boolean;
};

/**
 * Plays one guided tour the first time this person opens its screen. Finishing, skipping or
 * Escape saves it as seen on their account, so it doesn't play again on any device. Renders
 * nothing itself. Put it where the screen's data has loaded, so the tour has something to show.
 */
export function PageTour({ name, insideDialog = false }: PageTourProps) {
  const { data: me } = useMe();
  const [markTourSeen] = useMarkTourSeenMutation();
  const enabled = Array.isArray(me?.toursSeen) && !me.toursSeen.includes(name);

  useGuidedTour({
    steps: TOURS[name],
    enabled,
    insideDialog,
    onDone: () => void markTourSeen({ tour: name }),
  });

  return null;
}
