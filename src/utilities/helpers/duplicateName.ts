// "You already have a column called Done": a warning only. Duplicate project and column names are
// allowed (QA1 notes), but usually a mistake, so the form says so while you type.
const normalise = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** The existing name that matches (ignoring case and extra spaces), or null. */
export function duplicateName(name: string, existing: readonly string[]): string | null {
  const wanted = normalise(name);
  if (!wanted) return null;
  return existing.find((other) => normalise(other) === wanted) ?? null;
}
