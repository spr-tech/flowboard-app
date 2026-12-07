import { taskParamsSchema } from "@/models/validations/boardValidation";
import { route } from "@/server/lib/route";
import { restoreTask } from "@/server/tasks/tasks.service";

/** Undo a delete: the person who deleted it or the owner, within the Undo window. Returns the task. */
export const POST = route({ auth: true, params: taskParamsSchema }, ({ user, params }) =>
  restoreTask(user.id, params.taskId)
);
