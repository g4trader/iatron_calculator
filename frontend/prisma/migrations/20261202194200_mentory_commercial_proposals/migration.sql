CREATE TABLE "mentory_commercial_proposals" (
 "id" TEXT PRIMARY KEY,
 "applicationId" TEXT NOT NULL REFERENCES "mentory_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "actorId" TEXT NOT NULL,
 "snapshot" JSONB NOT NULL,
 "totalCents" INTEGER NOT NULL CHECK ("totalCents">0),
 "status" TEXT NOT NULL DEFAULT 'DRAFT' CHECK ("status" IN ('DRAFT','SENT','ACCEPTED','REJECTED','CANCELLED')),
 "validUntil" TIMESTAMP(3) NOT NULL,
 "revision" INTEGER NOT NULL DEFAULT 0 CHECK ("revision">=0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CHECK ("validUntil">"createdAt")
);
CREATE INDEX "mentory_commercial_proposals_applicationId_createdAt_idx" ON "mentory_commercial_proposals"("applicationId","createdAt");
CREATE INDEX "mentory_commercial_proposals_status_validUntil_idx" ON "mentory_commercial_proposals"("status","validUntil");
ALTER TABLE "mentory_commercial_proposals" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_proposals" FROM PUBLIC, anon, authenticated;
