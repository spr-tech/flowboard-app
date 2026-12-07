"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, X } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button/button";
import { FormFieldset } from "@/components/ui/form/formFieldset";
import { taskTitleField, TASK_TITLE_MAX } from "@/models/validations/boardValidation";
import { useCreateTaskMutation } from "@/services/tasksService";
import { applyApiError } from "@/utilities/helpers/applyApiError";
import { MemberTaskForm } from "./memberTaskForm";

const quickAddSchema = z.object({ title: taskTitleField });
type QuickAddValues = z.infer<typeof quickAddSchema>;

type QuickAddFormProps = {
  projectId: string;
  columnId: string;
  columnName: string;
  /** The member rule applies (my task, 20+ character description): open the small form instead. */
  needsDescription?: boolean;
};

/**
 * "+ Add task" at the bottom of a column. The owner's and managers' quick add is instant: Enter adds
 * and keeps the field open, focused, for the next one (the new card lights up at the top of the
 * column, but the column isn't scrolled to it, so this field stays in view); × or Esc closes.
 * Members get a small form for the description (and an optional due date) first; it stays open
 * the same way. A failed add keeps the text to try again.
 */
export function QuickAddForm({ projectId, columnId, columnName, needsDescription = false }: QuickAddFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [createTask] = useCreateTaskMutation();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<QuickAddValues>({ resolver: zodResolver(quickAddSchema), defaultValues: { title: "" } });
  // The field is disabled while saving, so focus goes back once saving has finished.
  const [addedCount, setAddedCount] = useState(0);
  const focusedFor = useRef(0);
  useEffect(() => {
    if (isSubmitting || addedCount === focusedFor.current) return;
    focusedFor.current = addedCount;
    setFocus("title");
  }, [addedCount, isSubmitting, setFocus]);

  if (!isOpen) {
    return (
      <Button
        text="Add task"
        variant="ghost"
        size="sm"
        startIcon={<Plus aria-hidden />}
        className="w-full justify-start"
        onClick={() => setIsOpen(true)}
        aria-label={`Add a task to ${columnName}`}
      />
    );
  }

  const close = () => {
    reset();
    setIsOpen(false);
  };

  if (needsDescription) {
    return <MemberTaskForm projectId={projectId} columnId={columnId} columnName={columnName} onClose={close} />;
  }

  const onSubmit = async ({ title }: QuickAddValues) => {
    try {
      // Highlighted, but not scrolled to: this input stays in view for the next task.
      await createTask({ projectId, columnId, title, scrollToNew: false }).unwrap();
      reset();
      setAddedCount((count) => count + 1);
    } catch (error) {
      applyApiError(error, ["title"], setError);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-2">
      <FormFieldset disabled={isSubmitting} className="contents">
        <input
          {...register("title")}
          autoFocus
          maxLength={TASK_TITLE_MAX}
          onKeyDown={onKeyDown}
          aria-label={`New task in ${columnName}`}
          aria-invalid={errors.title ? true : undefined}
          placeholder="What needs doing?"
          className="h-11 rounded-input border-[1.5px] border-line-strong bg-surface-card px-3 text-[15px] outline-none focus-visible:border-fg-primary"
        />
        {errors.title && (
          <p role="alert" className="text-xs text-danger">
            {errors.title.message}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-fg-muted">Enter to add</span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" startIcon={<X aria-hidden />} aria-label="Close" onClick={close} />
            <Button text="Add" loadingText="Adding…" type="submit" size="sm" isLoading={isSubmitting} />
          </div>
        </div>
      </FormFieldset>
    </form>
  );
}
