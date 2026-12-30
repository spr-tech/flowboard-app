// Guided tours (docs/plan/04-api.md, "Account").
import { z } from "zod";

import { TOUR_NAMES } from "@/utilities/enums/tourNames";

/** POST /api/me/tours: the tour that was finished, skipped or closed. */
export const markTourSeenSchema = z.object({ tour: z.enum(TOUR_NAMES) });
export type MarkTourSeenValues = z.infer<typeof markTourSeenSchema>;
