/** How many tasks one page of My tasks shows. */
export const MY_TASKS_PAGE_SIZE = 6;

/**
 * One page of grouped tasks. Pages fill in group order (Overdue, Today, This week, ...), so the
 * most urgent tasks are always on page 1; a group split across two pages appears on both, holding
 * only that page's tasks. `page` counts from 0 and is kept inside the pages there are (after a
 * refetch removes tasks, page 3 of 3 may become page 2 of 2).
 */
export function pageOfGroups<G extends { tasks: readonly unknown[] }>(
  groups: readonly G[],
  page: number,
  size: number = MY_TASKS_PAGE_SIZE
): { groups: G[]; page: number; pageCount: number } {
  const total = groups.reduce((sum, group) => sum + group.tasks.length, 0);
  const pageCount = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(0, page), pageCount - 1);
  const start = current * size;
  const end = start + size;

  const onPage: G[] = [];
  let seen = 0;
  for (const group of groups) {
    const from = Math.max(start - seen, 0);
    const to = Math.min(end - seen, group.tasks.length);
    if (from < to) onPage.push({ ...group, tasks: group.tasks.slice(from, to) });
    seen += group.tasks.length;
  }
  return { groups: onPage, page: current, pageCount };
}
