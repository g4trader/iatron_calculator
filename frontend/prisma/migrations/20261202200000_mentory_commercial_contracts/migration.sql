CREATE TABLE "mentory_commercial_contracts" (
 "id" TEXT PRIMARY KEY,
 "proposalId" TEXT NOT NULL UNIQUE REFERENCES "mentory_commercial_proposals"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL,
 "snapshot" JSONB NOT NULL,
 "totalCents" INTEGER NOT NULL CHECK ("totalCents">0),
 "currency" TEXT NOT NULL DEFAULT 'BRL' CHECK ("currency"='BRL'),
 "status" TEXT NOT NULL DEFAULT 'FORMALIZED' CHECK ("status" IN ('FORMALIZED','CANCELLED')),
 "formalizedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "evidenceReference" TEXT NOT NULL CHECK (length(trim("evidenceReference")) BETWEEN 3 AND 500),
 "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision">=0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "mentory_commercial_contracts_status_formalizedAt_idx" ON "mentory_commercial_contracts"("status","formalizedAt");
ALTER TABLE "mentory_commercial_contracts" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_contracts" FROM PUBLIC, anon, authenticated;
