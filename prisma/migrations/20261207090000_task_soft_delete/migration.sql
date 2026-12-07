-- Soft delete for tasks (fix-qa-bugs). Add-only: two nullable columns, an index and a foreign key.
-- Deleting a task now sets "deletedAt" (Undo clears it); a daily cron erases rows deleted more
-- than 24 hours ago. Existing rows keep NULL, so nothing already on a board changes.

ALTER TABLE "Task" ADD COLUMN "deletedAt" TIMESTAMP(3),
ADD COLUMN "deletedById" TEXT;

CREATE INDEX "Task_deletedAt_idx" ON "Task"("deletedAt");

ALTER TABLE "Task" ADD CONSTRAINT "Task_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
