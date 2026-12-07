"use client";

// Delete with Undo (docs/designs/app-screens.md, decision 5). No confirm dialog: the DELETE is
// sent at once and the task leaves the board straight away (tasksService.deleteTask). The server
// only hides it (soft delete), so a reload, a closed tab or other people never see it again, and
// the toast's Undo asks the server to restore it (only the person who deleted it, or the owner,
// within the Undo window).
import { useCallback } from "react";

import { toast } from "@/components/ui/toast/toast";
import { useDeleteTaskMutation, useRestoreTaskMutation } from "@/services/tasksService";
import { UNDO_WINDOW_MS } from "@/utilities/constants/taskDelete";

export { UNDO_WINDOW_MS };

export function useDeleteTask(projectId: string) {
  const [deleteTask] = useDeleteTaskMutation();
  const [restoreTask] = useRestoreTaskMutation();

  return useCallback(
    (task: { id: string; title: string }) => {
      deleteTask({ projectId, taskId: task.id })
        .unwrap()
        .then(() => {
          toast({
            type: "success",
            message: "Task deleted",
            id: `delete-task:${task.id}`,
            duration: UNDO_WINDOW_MS,
            action: {
              label: "Undo",
              onClick: () => {
                restoreTask({ projectId, taskId: task.id })
                  .unwrap()
                  .catch(() => {
                    // The base query showed why (too late, or not allowed).
                  });
              },
            },
          });
        })
        .catch(() => {
          // The task came back on the board; the base query showed why.
        });
    },
    [deleteTask, restoreTask, projectId]
  );
}
