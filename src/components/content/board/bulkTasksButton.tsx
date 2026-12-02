"use client";

import { ListPlus } from "lucide-react";

import { Button } from "@/components/ui/button/button";
import { useAppDispatch } from "@/stores/hooks";
import { dialogOpened } from "@/stores/uiSlice";

/** Owner, and managers who can create and assign: opens "Add tasks in bulk". */
export function BulkTasksButton() {
  const dispatch = useAppDispatch();
  return (
    <Button
      text="Add tasks in bulk"
      variant="secondary"
      startIcon={<ListPlus aria-hidden />}
      onClick={() => dispatch(dialogOpened({ kind: "bulkTasks" }))}
    />
  );
}
