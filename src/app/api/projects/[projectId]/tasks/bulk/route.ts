import { bulkCreateTasksSchema } from "@/models/validations/boardValidation";
import { projectParamsSchema } from "@/models/validations/projectValidation";
import { route } from "@/server/lib/route";
import { bulkCreateTasks } from "@/server/tasks/bulkTasks.service";

/** 1 to 50 tasks at once, all or nothing (owner, and managers who can create and assign). 201. */
export const POST = route(
  { auth: true, params: projectParamsSchema, body: bulkCreateTasksSchema, status: 201 },
  ({ user, params, body }) => bulkCreateTasks(user.id, params.projectId, body.tasks)
);
