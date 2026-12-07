-- Member views (feature-member-views). Add-only: three columns with defaults and one new table.
-- Existing rows keep today's behaviour: members can add tasks, members use their own view, and no
-- existing task shows "New" to members.

-- Project: the owner's "Members can add tasks" switch.
ALTER TABLE "Project" ADD COLUMN "membersCanAddTasks" BOOLEAN NOT NULL DEFAULT true;

-- ProjectMember: the board view a member used last (Team view or Your view).
ALTER TABLE "ProjectMember" ADD COLUMN "prefersTeamView" BOOLEAN NOT NULL DEFAULT false;

-- Task: created by the owner or a manager, so the rest of the team sees "New" until they open it.
ALTER TABLE "Task" ADD COLUMN "newForMembers" BOOLEAN NOT NULL DEFAULT false;

-- TaskSeen: who has opened such a task.
CREATE TABLE "TaskSeen" (
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "seenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskSeen_pkey" PRIMARY KEY ("taskId","userId")
);

CREATE INDEX "TaskSeen_userId_idx" ON "TaskSeen"("userId");

ALTER TABLE "TaskSeen" ADD CONSTRAINT "TaskSeen_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TaskSeen" ADD CONSTRAINT "TaskSeen_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
