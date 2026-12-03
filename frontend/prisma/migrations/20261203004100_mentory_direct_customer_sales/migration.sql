ALTER TABLE "mentory_commercial_proposals"
 ALTER COLUMN "applicationId" DROP NOT NULL,
 ADD COLUMN "customerId" TEXT,
 ADD CONSTRAINT "mentory_commercial_proposals_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 ADD CONSTRAINT "mentory_commercial_proposals_origin_check" CHECK (("applicationId" IS NOT NULL) <> ("customerId" IS NOT NULL));
CREATE INDEX "mentory_commercial_proposals_customerId_createdAt_idx" ON "mentory_commercial_proposals"("customerId","createdAt");
