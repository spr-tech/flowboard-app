"use client";

import { toast } from "@/components/ui/toast/toast";
import type { ProjectDetail } from "@/models/responses/projectResponses";
import { useUpdateProjectMutation } from "@/services/projectsService";
import { cn } from "@/utilities/helpers/cn";

type MembersAddTasksSwitchProps = { project: Pick<ProjectDetail, "id" | "membersCanAddTasks">; mayEdit: boolean };

const HELPER = "When off, members can't create tasks. They can still take tasks from the pool.";

/**
 * Settings › Tasks: "Members can add tasks" (owner only). Saves when it changes, with a toast; the
 * board refetches, so what shows is what the server saved. Everyone else reads the setting.
 */
export function MembersAddTasksSwitch({ project, mayEdit }: MembersAddTasksSwitchProps) {
  const [updateProject, { isLoading }] = useUpdateProjectMutation();
  const on = project.membersCanAddTasks;

  if (!mayEdit) {
    return (
      <p className="text-sm text-fg-secondary">
        {on ? "Members can add tasks." : "Members can't add tasks; they can take tasks from the pool."} Only the owner
        can change this.
      </p>
    );
  }

  const toggle = async () => {
    try {
      await updateProject({ projectId: project.id, membersCanAddTasks: !on }).unwrap();
      toast({ type: "success", message: "Task settings saved" });
    } catch {
      // The base query showed why; the switch stays as it was.
    }
  };

  return (
    <div className="flex items-center justify-between gap-4">
      <span className="min-w-0">
        <span className="block font-semibold">Members can add tasks</span>
        <span className="block text-sm text-fg-secondary">{HELPER}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Members can add tasks"
        disabled={isLoading}
        onClick={() => void toggle()}
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:ring-3 focus-visible:ring-focus focus-visible:outline-none disabled:cursor-wait",
          on ? "bg-surface-inverse" : "bg-line-strong"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "inline-block size-5 rounded-full bg-surface-card shadow transition-transform",
            on ? "translate-x-6" : "translate-x-1"
          )}
        />
      </button>
    </div>
  );
}
