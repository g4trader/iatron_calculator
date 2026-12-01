CREATE TABLE "mentory_student_tasks" (
 "id" TEXT PRIMARY KEY,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "creatorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "assigneeId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "title" TEXT NOT NULL CHECK (char_length(btrim("title")) BETWEEN 3 AND 150),
 "body" TEXT NOT NULL CHECK (char_length("body") <= 4000),
 "category" TEXT NOT NULL CHECK ("category" IN ('ONBOARDING','FOLLOW_UP','RENEWAL','SUPPORT','ENGAGEMENT')),
 "priority" TEXT NOT NULL DEFAULT 'NORMAL' CHECK ("priority" IN ('LOW','NORMAL','HIGH','URGENT')),
 "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING','IN_PROGRESS','COMPLETED','CANCELLED')),
 "dueAt" TIMESTAMP(3) NOT NULL,
 "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision" >= 0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "mentory_student_task_events" (
 "id" TEXT PRIMARY KEY,
 "taskId" TEXT NOT NULL REFERENCES "mentory_student_tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "fromStatus" TEXT CHECK ("fromStatus" IN ('PENDING','IN_PROGRESS','COMPLETED','CANCELLED')),
 "toStatus" TEXT NOT NULL CHECK ("toStatus" IN ('PENDING','IN_PROGRESS','COMPLETED','CANCELLED')),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "mentory_student_tasks_userId_status_dueAt_idx" ON "mentory_student_tasks"("userId","status","dueAt");
CREATE INDEX "mentory_student_tasks_assigneeId_status_dueAt_idx" ON "mentory_student_tasks"("assigneeId","status","dueAt");
CREATE INDEX "mentory_student_tasks_status_dueAt_idx" ON "mentory_student_tasks"("status","dueAt");
CREATE INDEX "mentory_student_task_events_taskId_createdAt_idx" ON "mentory_student_task_events"("taskId","createdAt");
ALTER TABLE "mentory_student_tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_student_task_events" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_student_tasks", "mentory_student_task_events" FROM PUBLIC, anon, authenticated;
