"use client";

import type { ProjectDetail } from "@/models/responses/projectResponses";
import { projectCan } from "@/utilities/helpers/projectPermissions";
import { AddColumnForm } from "./forms/addColumnForm";

type AddColumnAreaProps = {
  project: Pick<ProjectDetail, "id" | "me" | "memberTakeLimit" | "columns">;
  meId: string | null;
};

/**
 * "+ Add column" for whoever may add team columns: the owner, and managers with manageColumns
 * (docs/designs/app-screens.md). Nothing for anyone else.
 */
export function AddColumnArea({ project, meId }: AddColumnAreaProps) {
  if (!projectCan(project, meId, "column.add").allowed) return null;
  return (
    <div data-tour="add-column" className="w-full shrink-0 self-start md:w-auto">
      <AddColumnForm projectId={project.id} existingNames={project.columns.map((column) => column.name)} />
    </div>
  );
}
