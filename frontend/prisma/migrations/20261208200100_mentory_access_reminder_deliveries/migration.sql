CREATE TABLE "mentory_access_reminder_deliveries" (
 "id" TEXT NOT NULL,
 "userId" TEXT NOT NULL,
 "expiresAt" TIMESTAMPTZ(3) NOT NULL,
 "eventType" TEXT NOT NULL,
 "recipientEmail" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING',
 "attempts" INTEGER NOT NULL DEFAULT 0,
 "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "sentAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "mentory_access_reminder_deliveries_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "mentory_access_reminder_deliveries_userId_expiresAt_eventType_recipientEmail_key" ON "mentory_access_reminder_deliveries"("userId","expiresAt","eventType","recipientEmail");
CREATE INDEX "mentory_access_reminder_deliveries_status_nextAttemptAt_idx" ON "mentory_access_reminder_deliveries"("status","nextAttemptAt");

-- Internal server-side ledger; never expose recipient data through the public API.
ALTER TABLE "mentory_access_reminder_deliveries" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "mentory_access_reminder_deliveries" FROM anon, authenticated;
