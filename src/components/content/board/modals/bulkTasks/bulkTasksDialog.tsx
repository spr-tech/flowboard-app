"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";

import { Button } from "@/components/ui/button/button";
import { Dialog } from "@/components/ui/dialog/dialog";
import { toast } from "@/components/ui/toast/toast";
import type { ProjectDetail } from "@/models/responses/projectResponses";
import { useMembers } from "@/services/membersService";
import { useBulkCreateTasksMutation } from "@/services/tasksService";
import { useAppDispatch, useAppSelector } from "@/stores/hooks";
import { dialogClosed, selectOpenDialog } from "@/stores/uiSlice";
import { NETWORK_ERROR_MESSAGE } from "@/utilities/constants/errorMessages";
import { BULK_TASKS_MAX } from "@/models/validations/boardValidation";
import { isAppError } from "@/utilities/helpers/applyApiError";
import { bulkSuccessMessage, duplicateWarnings, firstProblem } from "@/utilities/helpers/bulkTaskChecks";
import { parseBulkTasks } from "@/utilities/helpers/bulkTaskParse";
import { cardFieldId, type Option } from "./bulkTaskCard";
import { CheckStep } from "./checkStep";
import { PasteStep } from "./pasteStep";
import { pastedCount, toBulkTasks, useBulkDraft, type CardField, type DraftCard, type SaveError } from "./useBulkDraft";

const CARD_FIELDS: readonly string[] = ["title", "description", "priority", "columnId", "assigneeId", "dueDate"];
/**
 * After "Check tasks", "Create" ignores clicks this long: on a phone a double-tap on Check would
 * otherwise land its second tap on Create, in the same spot, and skip the review.
 */
export const STEP_CLICK_GUARD_MS = 500;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Moves focus to a card's field (scrolling it into view), e.g. the card a save failed on. */
const focusField = (key: string, field: CardField) => document.getElementById(cardFieldId(key, field))?.focus();

/** A failed save, pointed at the card and field the server named (fields like "tasks.3.columnId"). */
function saveErrorFrom(error: unknown, cards: readonly DraftCard[]): SaveError {
  if (!isAppError(error)) return { key: null, message: NETWORK_ERROR_MESSAGE };
  for (const [path, message] of Object.entries(error.fields ?? {})) {
    const match = /^tasks\.(\d+)\.(\w+)$/.exec(path);
    const card = match ? cards[Number(match[1])] : undefined;
    if (card && match && CARD_FIELDS.includes(match[2]))
      return { key: card.key, field: match[2] as CardField, message };
  }
  return { key: null, message: `Nothing was saved. ${error.message}` };
}

/**
 * "Add tasks in bulk" (owner, and managers who can create and assign): paste, check and edit,
 * then create them all in one request, all or nothing. Every way of closing asks first once
 * something is pasted; a failed save keeps every edit and points at the problem card.
 */
export function BulkTasksDialog({ project }: { project: ProjectDetail }) {
  const dispatch = useAppDispatch();
  const isOpen = useAppSelector(selectOpenDialog)?.kind === "bulkTasks";
  const [draft, update] = useBulkDraft();
  const [bulkCreate, { isLoading: saving }] = useBulkCreateTasksMutation();
  const savingRef = useRef(false);
  // When the check step opened (see STEP_CLICK_GUARD_MS).
  const checkedAt = useRef(0);
  // The card to focus after a failed save, once saving ends (its fields are disabled until then).
  const focusAfterSave = useRef<{ key: string; field: CardField } | null>(null);
  // The members list has emails, so "sam@…" in an Assignee column matches too.
  const { data: memberList } = useMembers(project.id, { skip: !isOpen });

  const columns: Option[] = useMemo(
    () => project.columns.map((c) => ({ value: c.id, label: c.name })),
    [project.columns]
  );
  const assignees: Option[] = useMemo(
    () => [
      { value: "", label: "Unassigned" },
      ...project.members.map((m) => ({ value: m.id, label: m.name ?? "Unnamed member" })),
    ],
    [project.members]
  );
  const parsed = useMemo(() => parseBulkTasks(draft.text), [draft.text]);
  const duplicates = useMemo(
    () => duplicateWarnings(draft.cards, project.tasks, project.columns),
    [draft.cards, project.tasks, project.columns]
  );
  const problem = draft.step === "check" ? firstProblem(draft.cards) : null;
  const count = pastedCount(draft);

  useEffect(() => {
    if (saving || !focusAfterSave.current) return;
    focusField(focusAfterSave.current.key, focusAfterSave.current.field);
    focusAfterSave.current = null;
  }, [saving, draft.saveError]);

  const close = () => {
    update({ type: "reset" });
    dispatch(dialogClosed());
  };

  /** Escape, the × button and clicking outside all come here. */
  const requestClose = () => {
    if (saving) return;
    if (draft.confirmingDiscard) update({ type: "discardCancelled" });
    else if (count > 0) update({ type: "discardAsked" });
    else close();
  };

  const check = () => {
    const defaultColumn = project.columns.find((c) => !c.isDone) ?? project.columns[0];
    const members = (memberList ?? project.members.map((m) => ({ ...m, email: "" }))).map((m) => ({
      userId: m.id,
      name: m.name,
      email: m.email,
    }));
    checkedAt.current = Date.now();
    update({ type: "checked", context: { columns: project.columns, defaultColumn, members } });
  };

  const create = async () => {
    if (Date.now() - checkedAt.current < STEP_CLICK_GUARD_MS) return;
    if (problem) {
      if (problem.key && problem.field) focusField(problem.key, problem.field);
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const result = await bulkCreate({ projectId: project.id, tasks: toBulkTasks(draft.cards) }).unwrap();
      toast({ type: "success", message: bulkSuccessMessage(result.tasks, project.columns) });
      close();
    } catch (error) {
      const saveError = saveErrorFrom(error, draft.cards);
      update({ type: "saveFailed", error: saveError });
      if (saveError.key) focusAfterSave.current = { key: saveError.key, field: saveError.field ?? "title" };
    } finally {
      savingRef.current = false;
    }
  };

  const onChange = useCallback(
    (key: string, field: CardField, value: string) => update({ type: "cardChanged", key, field, value }),
    [update]
  );
  const onRemove = useCallback((key: string) => update({ type: "cardRemoved", key }), [update]);
  const onSetAll = useCallback(
    (field: "columnId" | "priority" | "assigneeId", value: string) => update({ type: "allChanged", field, value }),
    [update]
  );

  let title = "Add tasks in bulk";
  let description = "Paste a list or spreadsheet rows. You'll check every task before anything is created.";
  if (draft.confirmingDiscard) {
    title = `Discard ${plural(count, "pasted task")}?`;
    description = "What you pasted and any changes you made will be lost.";
  } else if (draft.step === "check") {
    title = `Check ${plural(draft.cards.length, "task")}`;
    description = "Nothing is saved until you create them. They're all created, or none are.";
  }

  const footerNote = problem?.message ?? (draft.saveError && !draft.saveError.key ? draft.saveError.message : null);

  let footer;
  if (draft.confirmingDiscard) {
    footer = (
      <>
        <Button text="Keep editing" variant="secondary" onClick={() => update({ type: "discardCancelled" })} />
        <Button text="Discard" variant="danger" onClick={close} />
      </>
    );
  } else if (draft.step === "paste") {
    footer = (
      <>
        <Button text="Cancel" variant="secondary" onClick={requestClose} />
        <Button text={`Check ${plural(parsed.total, "task")}`} disabled={parsed.total === 0} onClick={check} />
      </>
    );
  } else {
    footer = (
      <div className="flex w-full flex-col gap-3 sm:items-end">
        {footerNote && (
          <p role="alert" className="text-sm text-danger sm:text-right">
            {footerNote}
          </p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button text="Back" variant="secondary" disabled={saving} onClick={() => update({ type: "backToPaste" })} />
          <Button
            text={`Create ${plural(draft.cards.length, "task")}`}
            isLoading={saving}
            loadingText="Creating…"
            disabled={draft.cards.length === 0 || draft.cards.length > BULK_TASKS_MAX}
            onClick={create}
          />
        </div>
      </div>
    );
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={requestClose}
      title={title}
      description={description}
      width={draft.confirmingDiscard ? "sm" : "xl"}
      layout="sheet"
      footer={footer}
    >
      {draft.confirmingDiscard ? undefined : draft.step === "paste" ? (
        <PasteStep text={draft.text} parsed={parsed} onTextChange={(text) => update({ type: "textChanged", text })} />
      ) : (
        draft.summary && (
          <CheckStep
            summary={draft.summary}
            cards={draft.cards}
            columns={columns}
            assignees={assignees}
            duplicates={duplicates}
            saveError={draft.saveError}
            saving={saving}
            onChange={onChange}
            onRemove={onRemove}
            onSetAll={onSetAll}
          />
        )
      )}
    </Dialog>
  );
}
