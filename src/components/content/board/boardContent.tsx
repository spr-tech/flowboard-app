"use client";

import { useEffect } from "react";

import { ProjectLoadProblem } from "@/components/content/projects/projectLoadProblem";
import { useMe } from "@/services/accountService";
import { useProject } from "@/services/projectsService";
import { useAppDispatch, useAppSelector } from "@/stores/hooks";
import {
  boardFiltersReset,
  dialogClosed,
  selectBoardPriorityFilter,
  selectOnlyMyTasks,
  selectPendingDeleteTaskIds,
} from "@/stores/uiSlice";
import type { BoardFilters as Filters } from "@/utilities/helpers/boardView";
import { localToday } from "@/utilities/helpers/localToday";
import { projectCan } from "@/utilities/helpers/projectPermissions";
import { useDelayedFlag } from "@/utilities/hooks/useDelayedFlag";
import { flushPendingDeletes } from "@/utilities/hooks/useDeleteTask";
import { useTaskParam } from "@/utilities/hooks/useTaskParam";
import { BoardColumns } from "./boardColumns";
import { BoardFilters } from "./boardFilters";
import { BoardHeader } from "./boardHeader";
import { BoardSkeleton } from "./boardSkeleton";
import { BoardViewSwitch } from "./boardViewSwitch";
import { TaskDrawer } from "./drawer/taskDrawer";
import { BulkTasksDialog } from "./modals/bulkTasks/bulkTasksDialog";
import { DeleteColumnDialog } from "./modals/deleteColumnDialog";
import { InviteDialog } from "./modals/inviteDialog";

/** /projects/[projectId]: the board (docs/designs/app-screens.md, "Board"). */
export default function BoardContent({ projectId }: { projectId: string }) {
  const dispatch = useAppDispatch();
  const { data: project, error, isLoading, refetch } = useProject(projectId);
  const { data: me } = useMe();
  const { openTask } = useTaskParam();
  const filters: Filters = {
    priority: useAppSelector(selectBoardPriorityFilter),
    onlyMine: useAppSelector(selectOnlyMyTasks),
    meId: me?.id ?? null,
    hiddenIds: useAppSelector(selectPendingDeleteTaskIds),
    cardOrder: project?.me.cardOrder ?? null,
  };

  // Leaving the board: filters reset, an open dialog closes, and deletes still in their Undo
  // window are sent now rather than lost.
  useEffect(
    () => () => {
      dispatch(boardFiltersReset());
      dispatch(dialogClosed());
      flushPendingDeletes();
    },
    [dispatch]
  );

  const showSkeleton = useDelayedFlag(isLoading);

  if (isLoading) return <BoardSkeleton showShapes={showSkeleton} />;
  if (!project) return <ProjectLoadProblem error={error} onRetry={refetch} />;

  // Owners (and managers with both team orders) always see the team order: no switch for them.
  const meId = me?.id ?? null;
  const hasViews = !(
    projectCan(project, meId, "column.reorderTeam").allowed && projectCan(project, meId, "task.reorderTeam").allowed
  );
  const teamView = hasViews && project.me.prefersTeamView;
  // Team view: the board as the team has it, my own orders left out (not deleted).
  const shown = teamView ? { ...project, me: { ...project.me, columnOrder: null, cardOrder: null } } : project;

  return (
    <div className="flex flex-col gap-6">
      <BoardHeader project={project} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BoardFilters />
        <div className="flex flex-wrap items-center gap-3">
          {project.me.role === "MEMBER" && (
            <p className="text-sm text-fg-secondary">
              You&apos;ve taken {project.me.takenOpenCount} of {project.memberTakeLimit} open tasks.
            </p>
          )}
          {hasViews && (
            <BoardViewSwitch
              projectId={project.id}
              teamView={teamView}
              hasOwnOrder={!!(project.me.columnOrder || project.me.cardOrder)}
            />
          )}
        </div>
      </div>
      <BoardColumns
        project={shown}
        teamView={teamView}
        filters={{ ...filters, cardOrder: shown.me.cardOrder }}
        meId={me?.id ?? null}
        today={localToday()}
        onOpenTask={openTask}
      />
      <TaskDrawer project={project} meId={me?.id ?? null} />
      <DeleteColumnDialog project={project} />
      {projectCan(project, me?.id ?? null, "task.bulkCreate").allowed && <BulkTasksDialog project={project} />}
      {projectCan(project, me?.id ?? null, "member.invite").allowed && (
        <InviteDialog projectId={project.id} projectName={project.name} />
      )}
    </div>
  );
}
