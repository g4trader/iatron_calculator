CREATE TABLE "mentory_commercial_subscriptions" (
 "id" TEXT PRIMARY KEY,
 "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "contractId" TEXT NOT NULL UNIQUE REFERENCES "mentory_commercial_contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "productCode" TEXT NOT NULL,
 "compositionVersion" INTEGER NOT NULL,
 "startsAt" TIMESTAMPTZ(3) NOT NULL,
 "endsAt" TIMESTAMPTZ(3) NOT NULL,
 "revokedAt" TIMESTAMPTZ(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CHECK ("endsAt">"startsAt"),
 UNIQUE ("id","productCode","compositionVersion"),
 FOREIGN KEY ("productCode","compositionVersion") REFERENCES "mentory_commercial_compositions"("productCode","version") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "mentory_commercial_subscriptions_userId_endsAt_idx" ON "mentory_commercial_subscriptions"("userId","endsAt");
CREATE TABLE "mentory_commercial_service_grants" (
 "subscriptionId" TEXT NOT NULL,
 "productCode" TEXT NOT NULL,
 "compositionVersion" INTEGER NOT NULL,
 "serviceCode" TEXT NOT NULL,
 "startsAt" TIMESTAMPTZ(3) NOT NULL,
 "endsAt" TIMESTAMPTZ(3) NOT NULL,
 "revokedAt" TIMESTAMPTZ(3),
 CHECK ("endsAt">"startsAt"),
 PRIMARY KEY ("subscriptionId","serviceCode"),
 FOREIGN KEY ("subscriptionId","productCode","compositionVersion") REFERENCES "mentory_commercial_subscriptions"("id","productCode","compositionVersion") ON DELETE RESTRICT ON UPDATE CASCADE,
 FOREIGN KEY ("productCode","compositionVersion","serviceCode") REFERENCES "mentory_commercial_composition_services"("productCode","version","serviceCode") ON DELETE RESTRICT ON UPDATE CASCADE
);
ALTER TABLE "mentory_commercial_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_commercial_service_grants" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "mentory_commercial_subscriptions","mentory_commercial_service_grants" FROM PUBLIC, anon, authenticated;
