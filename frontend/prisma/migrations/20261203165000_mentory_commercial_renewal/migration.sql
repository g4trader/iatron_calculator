ALTER TABLE "mentory_commercial_proposals" ADD COLUMN "renewalOfId" TEXT;
ALTER TABLE "mentory_commercial_subscriptions" ADD COLUMN "renewalOfId" TEXT;
CREATE UNIQUE INDEX "mentory_commercial_subscriptions_renewalOfId_key" ON "mentory_commercial_subscriptions"("renewalOfId");
ALTER TABLE "mentory_commercial_proposals" ADD CONSTRAINT "mentory_commercial_proposals_renewalOfId_fkey" FOREIGN KEY ("renewalOfId") REFERENCES "mentory_commercial_subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "mentory_commercial_subscriptions" ADD CONSTRAINT "mentory_commercial_subscriptions_renewalOfId_fkey" FOREIGN KEY ("renewalOfId") REFERENCES "mentory_commercial_subscriptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "mentory_commercial_subscriptions" ADD CONSTRAINT "mentory_commercial_renewal_not_self" CHECK ("renewalOfId" IS NULL OR "renewalOfId" <> "id");
