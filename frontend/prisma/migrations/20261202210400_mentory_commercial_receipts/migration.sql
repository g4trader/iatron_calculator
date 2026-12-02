CREATE TABLE "mentory_commercial_receipts" (
"id" TEXT PRIMARY KEY,
"receivableId" TEXT NOT NULL REFERENCES "mentory_commercial_receivables"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
"actorId" TEXT NOT NULL,
"amountCents" INTEGER NOT NULL CHECK ("amountCents">0),
"kind" TEXT NOT NULL CHECK ("kind" IN ('PAYMENT','REVERSAL')),
"method" TEXT NOT NULL CHECK ("method" IN ('PIX','CREDIT_CARD','BOLETO','BANK_TRANSFER')),
"reference" TEXT NOT NULL CHECK (length(trim("reference")) BETWEEN 3 AND 500),
"occurredAt" TIMESTAMP(3) NOT NULL,
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"reversalOfId" TEXT UNIQUE REFERENCES "mentory_commercial_receipts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
CHECK (("kind"='PAYMENT' AND "reversalOfId" IS NULL) OR ("kind"='REVERSAL' AND "reversalOfId" IS NOT NULL))
);
CREATE INDEX "mentory_commercial_receipts_receivableId_createdAt_idx" ON "mentory_commercial_receipts"("receivableId","createdAt");
CREATE INDEX "mentory_commercial_receipts_occurredAt_idx" ON "mentory_commercial_receipts"("occurredAt");
ALTER TABLE "mentory_commercial_receipts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_receipts" FROM PUBLIC, anon, authenticated;
