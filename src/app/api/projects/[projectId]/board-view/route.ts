import { boardViewSchema } from "@/models/validations/boardValidation";
import { projectParamsSchema } from "@/models/validations/projectValidation";
import { setBoardView } from "@/server/columns/columnOrder.service";
import { route } from "@/server/lib/route";

/** Team view or Your view, remembered per project (people who can have their own order). */
export const PUT = route({ auth: true, params: projectParamsSchema, body: boardViewSchema }, ({ user, params, body }) =>
  setBoardView(user.id, params.projectId, body.teamView)
);
