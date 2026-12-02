CREATE TABLE "mentory_commercial_reconciliations" (
 "receiptId" TEXT PRIMARY KEY REFERENCES "mentory_commercial_receipts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL,
 "reference" TEXT NOT NULL UNIQUE CHECK (length(trim("reference")) BETWEEN 3 AND 500),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "mentory_commercial_reversals" (
 "receiptId" TEXT PRIMARY KEY REFERENCES "mentory_commercial_receipts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL,
 "reason" TEXT NOT NULL CHECK (length(trim("reason")) BETWEEN 3 AND 2000),
 "reference" TEXT NOT NULL UNIQUE CHECK (length(trim("reference")) BETWEEN 3 AND 500),
 "reversedAt" TIMESTAMP(3) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "mentory_commercial_reversals_reversedAt_idx" ON "mentory_commercial_reversals"("reversedAt");
ALTER TABLE "mentory_commercial_reconciliations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_commercial_reversals" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_reconciliations", "mentory_commercial_reversals" FROM PUBLIC, anon, authenticated;
