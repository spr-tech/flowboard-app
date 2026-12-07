"use client";

import { Textarea } from "@/components/ui/input/textarea";
import { BULK_TASKS_MAX, describeParse, type BulkParseResult } from "@/utilities/helpers/bulkTaskParse";

type PasteStepProps = {
  text: string;
  parsed: BulkParseResult;
  onTextChange: (text: string) => void;
};

/** Step 1: paste lines or spreadsheet rows. Says how it read them as you go. */
export function PasteStep({ text, parsed, onTextChange }: PasteStepProps) {
  return (
    <div className="flex flex-col gap-3">
      <Textarea
        label="Your tasks"
        value={text}
        onChange={(event) => onTextChange(event.target.value)}
        rows={10}
        autoFocus
        placeholder={"One task per line, or paste rows from a spreadsheet:\nWrite the brief\nBook the venue"}
        helperText={`Spreadsheet columns: title, description, priority, due date, or add a header row (Assignee and Column work too). Up to ${BULK_TASKS_MAX} tasks.`}
      />
      {parsed.total > 0 && (
        <p className="text-sm text-fg-secondary" role="status">
          {describeParse(parsed)}
          {parsed.overLimit && (
            <span className="text-warning">
              {" "}
              · {parsed.total} tasks: remove {parsed.total - BULK_TASKS_MAX} before creating them ({BULK_TASKS_MAX} at
              most)
            </span>
          )}
        </p>
      )}
    </div>
  );
}
