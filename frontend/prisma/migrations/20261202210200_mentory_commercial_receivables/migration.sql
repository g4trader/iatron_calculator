CREATE TABLE "mentory_commercial_receivables" (
 "id" TEXT PRIMARY KEY,
 "contractId" TEXT NOT NULL REFERENCES "mentory_commercial_contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "sequence" INTEGER NOT NULL CHECK ("sequence">=0),
 "amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
 "dueAt" TIMESTAMP(3) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("contractId","sequence")
);
CREATE INDEX "mentory_commercial_receivables_dueAt_idx" ON "mentory_commercial_receivables"("dueAt");
ALTER TABLE "mentory_commercial_receivables" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_receivables" FROM PUBLIC, anon, authenticated;
