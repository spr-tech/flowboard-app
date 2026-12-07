"use client";

import { memo } from "react";
import { Columns3, Flag, TriangleAlert, UserRound, X } from "lucide-react";

import { Button } from "@/components/ui/button/button";
import { DateField } from "@/components/ui/input/dateField";
import { Input } from "@/components/ui/input/input";
import { NativeSelect } from "@/components/ui/input/nativeSelect";
import { Textarea } from "@/components/ui/input/textarea";
import { TASK_DESCRIPTION_MAX, TASK_TITLE_MAX } from "@/models/validations/boardValidation";
import type { BulkPriority } from "@/utilities/helpers/bulkTaskValues";
import { cn } from "@/utilities/helpers/cn";
import type { CardField, DraftCard, SaveError } from "./useBulkDraft";

export type Option = { value: string; label: string };

export const PRIORITY_OPTIONS: Option[] = [
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

// The priority chips' text colours: red High, amber Medium, blue Low.
const priorityDot: Record<BulkPriority, string> = {
  HIGH: "bg-status-high-fg",
  MEDIUM: "bg-status-medium-fg",
  LOW: "bg-status-low-fg",
};

/** The id of a card's field, so a failed save (or "Create N tasks") can focus it. */
export const cardFieldId = (key: string, field: CardField) => `${key}-${field}`;

type BulkTaskCardProps = {
  card: DraftCard;
  index: number;
  columns: Option[];
  assignees: Option[];
  duplicate?: string;
  /** The last save failed on this card. */
  saveError?: SaveError;
  disabled: boolean;
  onChange: (key: string, field: CardField, value: string) => void;
  onRemove: (key: string) => void;
};

/** Problems the server would refuse, shown on the field as soon as they exist. */
function localErrors(card: DraftCard): Partial<Record<CardField, string>> {
  const title = card.title.trim();
  const errors: Partial<Record<CardField, string>> = {};
  if (title === "") errors.title = "Fill in a title, or remove this card";
  else if (title.length > TASK_TITLE_MAX) errors.title = `${title.length} characters: ${TASK_TITLE_MAX} at most`;
  if (card.description.length > TASK_DESCRIPTION_MAX) {
    errors.description = `${card.description.length} characters: ${TASK_DESCRIPTION_MAX} at most`;
  }
  return errors;
}

/** One pasted task: title, description, then column, priority, assignee and due date. */
export const BulkTaskCard = memo(function BulkTaskCard({
  card,
  index,
  columns,
  assignees,
  duplicate,
  saveError,
  disabled,
  onChange,
  onRemove,
}: BulkTaskCardProps) {
  const n = index + 1;
  const errors = { ...localErrors(card), ...(saveError?.field ? { [saveError.field]: saveError.message } : {}) };
  const id = (field: CardField) => cardFieldId(card.key, field);
  const change = (field: CardField) => (event: { target: { value: string } }) =>
    onChange(card.key, field, event.target.value);
  const hasError = Object.keys(errors).length > 0 || (saveError && !saveError.field);

  return (
    <fieldset
      id={`${card.key}-card`}
      disabled={disabled}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-card border-[1.5px] bg-surface-card p-4",
        hasError ? "border-danger" : "border-line-subtle"
      )}
    >
      <legend className="sr-only">Card {n}</legend>
      <div className="flex items-center justify-between gap-3">
        <span aria-hidden className="text-sm font-semibold text-fg-muted">
          Card {n}
        </span>
        <Button
          variant="ghost"
          size="sm"
          startIcon={<X aria-hidden />}
          aria-label={`Remove card ${n}`}
          onClick={() => onRemove(card.key)}
        />
      </div>

      <Input
        id={id("title")}
        label="Title"
        value={card.title}
        onChange={change("title")}
        error={errors.title}
        className="h-11 text-sm md:text-sm"
      />
      <Textarea
        id={id("description")}
        label="Description (optional)"
        value={card.description}
        onChange={change("description")}
        error={errors.description}
        rows={2}
        className="text-sm"
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <NativeSelect
          id={id("columnId")}
          label="Column"
          icon={<Columns3 aria-hidden />}
          options={columns}
          value={card.columnId}
          onChange={change("columnId")}
          warning={card.warnings.columnId}
          error={errors.columnId}
        />
        <NativeSelect
          id={id("priority")}
          label="Priority"
          labelAdornment={<span aria-hidden className={cn("size-2 rounded-full", priorityDot[card.priority])} />}
          icon={<Flag aria-hidden />}
          options={PRIORITY_OPTIONS}
          value={card.priority}
          onChange={change("priority")}
          warning={card.warnings.priority}
          error={errors.priority}
        />
        <NativeSelect
          id={id("assigneeId")}
          label="Assignee"
          icon={<UserRound aria-hidden />}
          options={assignees}
          value={card.assigneeId}
          onChange={change("assigneeId")}
          warning={card.warnings.assigneeId}
          error={errors.assigneeId}
        />
        <DateField
          id={id("dueDate")}
          label="Due date"
          value={card.dueDate}
          onChange={change("dueDate")}
          hint={card.dueDateWrittenOut}
          warning={card.warnings.dueDate}
          error={errors.dueDate}
        />
      </div>

      {duplicate && (
        <p className="flex items-center gap-1.5 text-xs text-warning">
          <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
          {duplicate}
        </p>
      )}
      {saveError && !saveError.field && <p className="text-xs text-danger">{saveError.message}</p>}
    </fieldset>
  );
});
