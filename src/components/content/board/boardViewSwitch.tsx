"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button/button";
import { Dialog } from "@/components/ui/dialog/dialog";
import { useResetColumnOrderMutation, useSetBoardViewMutation } from "@/services/columnsService";
import { cn } from "@/utilities/helpers/cn";

type BoardViewSwitchProps = {
  projectId: string;
  teamView: boolean;
  /** I've arranged columns or cards for myself: Your view offers to clear that. */
  hasOwnOrder: boolean;
};

const VIEWS = [
  { teamView: false, label: "Your view" },
  { teamView: true, label: "Team view" },
] as const;

/**
 * For people whose drags change only their own view (members, and managers without the team
 * order). "Your view" shows the columns and cards as I arranged them; "Team view" shows the team's
 * order, where rearranging is off (moving my task to another column still works). The choice is
 * remembered per project. Owners never see this: their order is the team order.
 */
export function BoardViewSwitch({ projectId, teamView, hasOwnOrder }: BoardViewSwitchProps) {
  const [setBoardView] = useSetBoardViewMutation();
  const [resetOrder, { isLoading: isClearing }] = useResetColumnOrderMutation();
  const [isConfirming, setIsConfirming] = useState(false);

  const choose = (next: boolean) => {
    if (next === teamView) return;
    void setBoardView({ projectId, teamView: next })
      .unwrap()
      .catch(() => undefined);
  };

  const clear = async () => {
    try {
      await resetOrder(projectId).unwrap();
      setIsConfirming(false);
    } catch {
      // Put back by the optimistic update; the base query showed why.
    }
  };

  return (
    <div data-tour="board-views" className="flex flex-wrap items-center gap-2">
      <div role="group" aria-label="Board view" className="flex rounded-full bg-surface-sunken p-1 text-sm">
        {VIEWS.map((view) => {
          const isOn = view.teamView === teamView;
          return (
            <button
              key={view.label}
              type="button"
              aria-pressed={isOn}
              onClick={() => choose(view.teamView)}
              className={cn(
                "h-8 cursor-pointer rounded-full px-3.5 font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-focus focus-visible:outline-none",
                isOn ? "bg-surface-card text-fg-primary shadow-sm" : "text-fg-secondary hover:text-fg-primary"
              )}
            >
              {view.label}
            </button>
          );
        })}
      </div>
      {!teamView && hasOwnOrder && (
        <Button text="Clear my order" variant="ghost" size="sm" onClick={() => setIsConfirming(true)} />
      )}
      <Dialog
        isOpen={isConfirming}
        onClose={() => setIsConfirming(false)}
        width="sm"
        title="Clear your order?"
        description="Your columns and cards go back to the team's order. This can't be undone."
        footer={
          <>
            <Button text="Cancel" variant="ghost" onClick={() => setIsConfirming(false)} />
            <Button
              text="Clear my order"
              loadingText="Clearing…"
              variant="danger"
              isLoading={isClearing}
              onClick={() => void clear()}
            />
          </>
        }
      />
    </div>
  );
}
