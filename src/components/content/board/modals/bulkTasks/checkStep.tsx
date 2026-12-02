"use client";

import { describeParse } from "@/utilities/helpers/bulkTaskParse";
import { BulkTaskCard, type Option } from "./bulkTaskCard";
import { ShortcutsBar } from "./shortcutsBar";
import type { CardField, DraftCard, ParseSummary, SaveError } from "./useBulkDraft";

type CheckStepProps = {
  summary: ParseSummary;
  cards: DraftCard[];
  columns: Option[];
  assignees: Option[];
  duplicates: Map<string, string>;
  saveError: SaveError | null;
  saving: boolean;
  onChange: (key: string, field: CardField, value: string) => void;
  onRemove: (key: string) => void;
  onSetAll: (field: "columnId" | "priority" | "assigneeId", value: string) => void;
};

/** Step 2: one card per task to check and edit, with "Set all" shortcuts above. */
export function CheckStep({
  summary,
  cards,
  columns,
  assignees,
  duplicates,
  saveError,
  saving,
  onChange,
  onRemove,
  onSetAll,
}: CheckStepProps) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-fg-secondary">{describeParse(summary)}</p>
      {cards.length > 0 && (
        <ShortcutsBar columns={columns} assignees={assignees} disabled={saving} onSetAll={onSetAll} />
      )}
      <ol className="flex flex-col gap-3" aria-label="Tasks to create">
        {cards.map((card, index) => (
          <li key={card.key}>
            <BulkTaskCard
              card={card}
              index={index}
              columns={columns}
              assignees={assignees}
              duplicate={duplicates.get(card.key)}
              saveError={saveError?.key === card.key ? saveError : undefined}
              disabled={saving}
              onChange={onChange}
              onRemove={onRemove}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}
