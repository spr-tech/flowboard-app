import { ApiError } from "@/server/lib/errors";
import { isCronAuthorised } from "@/server/lib/cronAuth";
import { route } from "@/server/lib/route";
import { purgeDeletedTasks } from "@/server/tasks/taskPurge.service";

/** Vercel Cron, once a day (vercel.json): erases tasks deleted more than 24 hours ago. */
export const GET = route({ auth: false }, ({ request }) => {
  if (!isCronAuthorised(request.headers.get("authorization"))) {
    throw new ApiError(401, "UNAUTHENTICATED", "Not allowed.");
  }
  return purgeDeletedTasks();
});
