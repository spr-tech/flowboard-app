"use client";

import { Columns3, Flag, UserRound } from "lucide-react";

import { NativeSelect } from "@/components/ui/input/nativeSelect";
import { PRIORITY_OPTIONS, type Option } from "./bulkTaskCard";

type ShortcutField = "columnId" | "priority" | "assigneeId";

type ShortcutsBarProps = {
  columns: Option[];
  assignees: Option[];
  disabled: boolean;
  onSetAll: (field: ShortcutField, value: string) => void;
};

/** A placeholder first option, so picking anything (even the first real one) is a change. */
const withPlaceholder = (options: Option[]) => [{ value: "__pick", label: "Set all…" }, ...options];

/** "Set all": one pick changes that field on every card. The picker returns to "Set all…". */
export function ShortcutsBar({ columns, assignees, disabled, onSetAll }: ShortcutsBarProps) {
  const pick = (field: ShortcutField) => (event: { target: { value: string } }) => {
    if (event.target.value !== "__pick") onSetAll(field, event.target.value);
  };

  return (
    <div
      className="grid grid-cols-2 gap-3 rounded-card bg-surface-sunken p-4 md:grid-cols-3"
      role="group"
      aria-label="Change every card"
    >
      <NativeSelect
        label="Column for all"
        icon={<Columns3 aria-hidden />}
        options={withPlaceholder(columns)}
        value="__pick"
        onChange={pick("columnId")}
        disabled={disabled}
      />
      <NativeSelect
        label="Priority for all"
        icon={<Flag aria-hidden />}
        options={withPlaceholder(PRIORITY_OPTIONS)}
        value="__pick"
        onChange={pick("priority")}
        disabled={disabled}
      />
      <NativeSelect
        label="Assignee for all"
        icon={<UserRound aria-hidden />}
        options={withPlaceholder(assignees)}
        value="__pick"
        onChange={pick("assigneeId")}
        disabled={disabled}
        className="col-span-2 md:col-span-1"
      />
    </div>
  );
}
