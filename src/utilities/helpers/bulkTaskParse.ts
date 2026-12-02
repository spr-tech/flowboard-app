// Turns pasted text into raw task rows for "Add tasks in bulk". Pure: no React, no fetch.
// A paste with a tab anywhere is read as spreadsheet cells; anything else as one task per line.

import { BULK_TASKS_MAX } from "@/models/validations/boardValidation";

export { BULK_TASKS_MAX };

export type BulkField = "title" | "description" | "priority" | "dueDate" | "assignee" | "column";

/** One pasted task, values exactly as typed (trimmed). bulkTaskValues turns them into real values. */
export type RawBulkRow = Record<BulkField, string>;

export type BulkParseMode = "spreadsheet" | "lines";

export interface BulkParseResult {
  mode: BulkParseMode;
  /** Spreadsheet mode: the widest row's cell count. Lines mode: 1. */
  columnCount: number;
  hasHeader: boolean;
  /** Header cells that name no task field, e.g. "Estimate". Their cells are not read. */
  ignoredHeaders: string[];
  rows: RawBulkRow[];
  total: number;
  overLimit: boolean;
}

/** Without a header row, spreadsheet columns are read in this order. */
const DEFAULT_ORDER: BulkField[] = ["title", "description", "priority", "dueDate"];

const HEADER_NAMES: Record<string, BulkField> = {
  title: "title",
  task: "title",
  "task name": "title",
  name: "title",
  summary: "title",
  description: "description",
  details: "description",
  notes: "description",
  priority: "priority",
  due: "dueDate",
  "due date": "dueDate",
  "due on": "dueDate",
  deadline: "dueDate",
  date: "dueDate",
  assignee: "assignee",
  "assigned to": "assignee",
  owner: "assignee",
  who: "assignee",
  column: "column",
  status: "column",
  list: "column",
  stage: "column",
};

const BULLET = /^\s*(?:[-•*]|\d{1,3}[.)])\s+/;

function emptyRow(): RawBulkRow {
  return { title: "", description: "", priority: "", dueDate: "", assignee: "", column: "" };
}

function cleanTitle(value: string): string {
  return value.replace(BULLET, "").replace(/\s+/g, " ").trim();
}

function headerKey(cell: string): string {
  return cell.trim().toLowerCase().replace(/\s+/g, " ").replace(/[:*]$/, "");
}

/**
 * Splits tab-separated text into rows of cells. Google Sheets and Excel wrap a cell in quotes when
 * it holds a line break, a tab or a quote (inner quotes doubled), so a quoted cell never splits.
 */
export function splitSpreadsheet(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let i = 0;
  let atCellStart = true;

  while (i < text.length) {
    const ch = text[i];
    if (atCellStart && ch === '"') {
      // Quoted cell: read to the closing quote.
      i += 1;
      while (i < text.length) {
        if (text[i] === '"') {
          if (text[i + 1] === '"') {
            cell += '"';
            i += 2;
            continue;
          }
          i += 1;
          break;
        }
        cell += text[i];
        i += 1;
      }
      atCellStart = false;
      continue;
    }
    if (ch === "\t") {
      row.push(cell);
      cell = "";
      atCellStart = true;
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      atCellStart = true;
    } else {
      cell += ch;
      atCellStart = false;
    }
    i += 1;
  }
  row.push(cell);
  rows.push(row);
  return rows.map((r) => r.map((c) => c.replace(/\r\n?/g, "\n").trim()));
}

/** Reads a header row, or returns null when the row looks like data. */
function readHeader(cells: string[]): (BulkField | null)[] | null {
  const filled = cells.filter((c) => c.trim() !== "");
  if (filled.length === 0) return null;
  const fields = cells.map((c) => HEADER_NAMES[headerKey(c)] ?? null);
  const known = fields.filter((f) => f !== null).length;
  // A header names the title column and most of its cells are header words.
  return fields.includes("title") && known * 2 >= filled.length ? fields : null;
}

function parseSpreadsheet(text: string): Omit<BulkParseResult, "total" | "overLimit"> {
  const table = splitSpreadsheet(text).filter((cells) => cells.some((c) => c !== ""));
  const columnCount = table.reduce((max, cells) => Math.max(max, cells.length), 0);
  const header = table.length > 0 ? readHeader(table[0]) : null;
  const order: (BulkField | null)[] = header ?? DEFAULT_ORDER;
  const body = header ? table.slice(1) : table;
  const ignoredHeaders = header ? table[0].filter((cell, i) => cell !== "" && header[i] === null) : [];

  const rows = body.map((cells) => {
    const row = emptyRow();
    cells.forEach((value, index) => {
      const field = order[index];
      if (field && row[field] === "") row[field] = value;
    });
    row.title = cleanTitle(row.title);
    return row;
  });
  return { mode: "spreadsheet", columnCount, hasHeader: header !== null, ignoredHeaders, rows };
}

function parseLines(text: string): Omit<BulkParseResult, "total" | "overLimit"> {
  const rows = text
    .split(/\r\n|\r|\n/)
    .map(cleanTitle)
    .filter((title) => title !== "")
    .map((title) => ({ ...emptyRow(), title }));
  return { mode: "lines", columnCount: 1, hasHeader: false, ignoredHeaders: [], rows };
}

export function parseBulkTasks(text: string): BulkParseResult {
  const parsed = text.includes("\t") ? parseSpreadsheet(text) : parseLines(text);
  // Spreadsheet rows with only an empty title (other cells filled) stay, so the check step flags them.
  const rows = parsed.rows.filter((row) => Object.values(row).some((v) => v !== ""));
  return { ...parsed, rows, total: rows.length, overLimit: rows.length > BULK_TASKS_MAX };
}

/** "Read as a spreadsheet, 4 columns (ignored: Estimate)" or "Read as 6 lines". */
export function describeParse(
  result: Pick<BulkParseResult, "mode" | "columnCount" | "total" | "ignoredHeaders">,
): string {
  if (result.mode === "spreadsheet") {
    const n = result.columnCount;
    const ignored = result.ignoredHeaders.length > 0 ? ` (ignored: ${result.ignoredHeaders.join(", ")})` : "";
    return `Read as a spreadsheet, ${n} ${n === 1 ? "column" : "columns"}${ignored}`;
  }
  return `Read as ${result.total} ${result.total === 1 ? "line" : "lines"}`;
}
