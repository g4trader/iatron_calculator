CREATE TABLE "mentory_commercial_receipts" (
 "id" TEXT PRIMARY KEY,
 "receivableId" TEXT NOT NULL REFERENCES "mentory_commercial_receivables"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL,
 "amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
 "method" TEXT NOT NULL CHECK ("method" IN ('PIX','CREDIT_CARD','BOLETO','BANK_TRANSFER')),
 "reference" TEXT NOT NULL UNIQUE CHECK (length(trim("reference")) BETWEEN 3 AND 500),
 "paidAt" TIMESTAMP(3) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "mentory_commercial_receipts_receivableId_paidAt_idx" ON "mentory_commercial_receipts"("receivableId","paidAt");
CREATE INDEX "mentory_commercial_receipts_paidAt_idx" ON "mentory_commercial_receipts"("paidAt");
ALTER TABLE "mentory_commercial_receipts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_receipts" FROM PUBLIC, anon, authenticated;
