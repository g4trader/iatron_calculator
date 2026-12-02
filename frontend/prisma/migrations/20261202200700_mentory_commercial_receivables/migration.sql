CREATE TABLE "mentory_commercial_receivables" (
 "id" TEXT PRIMARY KEY,
 "contractId" TEXT NOT NULL REFERENCES "mentory_commercial_contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "sequence" INTEGER NOT NULL CHECK ("sequence" BETWEEN 0 AND 120),
 "amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
 "dueAt" TIMESTAMP(3) NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'OPEN' CHECK ("status" IN ('OPEN','CANCELLED')),
 "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision">=0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 UNIQUE ("contractId","sequence")
);
CREATE INDEX "mentory_commercial_receivables_status_dueAt_idx" ON "mentory_commercial_receivables"("status","dueAt");
ALTER TABLE "mentory_commercial_receivables" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_receivables" FROM PUBLIC, anon, authenticated;
