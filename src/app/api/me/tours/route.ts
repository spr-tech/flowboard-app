import { markTourSeenSchema } from "@/models/validations/tourValidation";
import { markTourSeen, resetTours } from "@/server/account/account.service";
import { route } from "@/server/lib/route";

/** A guided tour was finished, skipped or closed. Returns me. */
export const POST = route({ auth: true, body: markTourSeenSchema }, ({ user, body }) =>
  markTourSeen(user.id, body.tour)
);

/** "Replay tours": clears the seen list. Returns me. */
export const DELETE = route({ auth: true }, ({ user }) => resetTours(user.id));
