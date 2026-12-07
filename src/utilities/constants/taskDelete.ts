// Deleting a task (fix-qa-bugs): the DELETE is sent at once and only hides the task (soft delete).
// The toast offers Undo for UNDO_WINDOW_MS; the server accepts Undo a little longer, so a slow
// network doesn't refuse a click made in time. A daily cron erases tasks deleted over
// PURGE_AFTER_MS ago, with their notes.
export const UNDO_WINDOW_MS = 5000;
export const RESTORE_GRACE_MS = 10_000;
export const PURGE_AFTER_MS = 24 * 60 * 60 * 1000;
