// Turns the raw text of one pasted cell into a real task value. Unknown values fall back to a
// default and return a warning, so the check step can show it in amber. No time-zone maths:
// dates stay as calendar days ("YYYY-MM-DD") from start to finish.

export type BulkPriority = "LOW" | "MEDIUM" | "HIGH";

export interface Resolved<T> {
  value: T;
  /** Set when the pasted text was not understood and a default was used. */
  warning?: string;
}

export interface ResolvedDate extends Resolved<string | null> {
  /** "3 Apr 2026", set when day and month could be swapped (both 12 or under). */
  writtenOut?: string;
}

export interface BulkMember {
  userId: string;
  name: string | null;
  email: string;
}

export interface BulkColumn {
  id: string;
  name: string;
}

const PRIORITY_LABEL: Record<BulkPriority, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" };

const PRIORITY_WORDS: Record<string, BulkPriority> = {
  high: "HIGH",
  h: "HIGH",
  "1": "HIGH",
  p1: "HIGH",
  medium: "MEDIUM",
  med: "MEDIUM",
  m: "MEDIUM",
  "2": "MEDIUM",
  p2: "MEDIUM",
  normal: "MEDIUM",
  low: "LOW",
  l: "LOW",
  "3": "LOW",
  p3: "LOW",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Lower case, trimmed, inner spaces collapsed: for comparing names, titles and columns. */
export function looseKey(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

export function resolvePriority(raw: string, fallback: BulkPriority = "MEDIUM"): Resolved<BulkPriority> {
  const text = raw.trim();
  if (text === "") return { value: fallback };
  const value = PRIORITY_WORDS[looseKey(text)];
  if (value) return { value };
  return { value: fallback, warning: `Priority '${text}' not recognised, set to ${PRIORITY_LABEL[fallback]}` };
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** "3 Apr 2026" from a calendar day, without going through Date. */
export function writeOutDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Accepts YYYY-MM-DD or DD/MM/YYYY (also DD-MM-YYYY and DD.MM.YYYY). */
export function resolveDueDate(raw: string): ResolvedDate {
  const text = raw.trim();
  if (text === "") return { value: null };

  let year: number;
  let month: number;
  let day: number;
  let dayFirst = false;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text);
  if (iso) {
    [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  } else if (dmy) {
    [day, month, year] = [Number(dmy[1]), Number(dmy[2]), Number(dmy[3])];
    dayFirst = true;
  } else {
    return { value: null, warning: `Due date '${text}' not recognised, left empty` };
  }

  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return { value: null, warning: `Due date '${text}' is not a real date, left empty` };
  }
  const value = `${year}-${pad(month)}-${pad(day)}`;
  return dayFirst && day <= 12 && month <= 12 ? { value, writtenOut: writeOutDate(value) } : { value };
}

/** By email (exact) or by name (full name, then first name). Two matches: flagged, left unassigned. */
export function resolveAssignee(raw: string, members: BulkMember[]): Resolved<string | null> {
  const text = raw.trim();
  if (text === "") return { value: null };
  const key = looseKey(text);

  const byEmail = members.filter((m) => m.email.toLowerCase() === key);
  if (byEmail.length === 1) return { value: byEmail[0].userId };

  let matches = members.filter((m) => m.name !== null && looseKey(m.name) === key);
  if (matches.length === 0) {
    matches = members.filter((m) => m.name !== null && looseKey(m.name).split(" ")[0] === key);
  }
  if (matches.length === 1) return { value: matches[0].userId };
  if (matches.length > 1) {
    return { value: null, warning: `${matches.length} members match '${text}', left unassigned` };
  }
  return { value: null, warning: `Assignee '${text}' is not a member, left unassigned` };
}

/** By column name, ignoring case and extra spaces. Unknown: the fallback column. */
export function resolveColumn(raw: string, columns: BulkColumn[], fallback: BulkColumn): Resolved<string> {
  const text = raw.trim();
  if (text === "") return { value: fallback.id };
  const match = columns.find((c) => looseKey(c.name) === looseKey(text));
  if (match) return { value: match.id };
  return { value: fallback.id, warning: `Column '${text}' not found, set to ${fallback.name}` };
}
