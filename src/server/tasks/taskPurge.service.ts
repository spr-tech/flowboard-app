// The daily clean-up (Vercel Cron, /api/cron/purge-deleted-tasks): erases tasks deleted more than
// 24 hours ago. Their notes go with them (TaskNote cascades); their Activity rows stay, with
// taskId cleared (SetNull) and the title kept in meta. No Activity row is written: nobody acted,
// and the delete itself was already logged.
import { prisma } from "@/server/lib/prisma";
import { PURGE_AFTER_MS } from "@/utilities/constants/taskDelete";

export async function purgeDeletedTasks(now = new Date()): Promise<{ purged: number }> {
  const { count } = await prisma.task.deleteMany({
    where: { deletedAt: { lt: new Date(now.getTime() - PURGE_AFTER_MS) } },
  });
  return { purged: count };
}
