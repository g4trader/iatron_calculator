ALTER TABLE "mentory_commercial_offers" ADD CONSTRAINT "mentory_commercial_offers_code_version_productCode_key" UNIQUE ("code","version","productCode");
CREATE TABLE "mentory_commercial_conditions" (
 "code" TEXT NOT NULL, "version" INTEGER NOT NULL CHECK ("version">0),
 "productCode" TEXT NOT NULL REFERENCES "mentory_commercial_products"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
 "offerCode" TEXT, "offerVersion" INTEGER,
 "method" TEXT NOT NULL CHECK ("method" IN ('PIX','CREDIT_CARD','BOLETO','BANK_TRANSFER')),
 "maxInstallments" INTEGER NOT NULL CHECK ("maxInstallments" BETWEEN 1 AND 120),
 "minEntryCents" INTEGER NOT NULL DEFAULT 0 CHECK ("minEntryCents">=0),
 "interestBps" INTEGER NOT NULL DEFAULT 0 CHECK ("interestBps">=0),
 "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "endsAt" TIMESTAMP(3), "active" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("code","version"),
 FOREIGN KEY ("offerCode","offerVersion","productCode") REFERENCES "mentory_commercial_offers"("code","version","productCode") ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK (("offerCode" IS NULL)=("offerVersion" IS NULL)),
 CHECK ("endsAt" IS NULL OR "endsAt">"startsAt")
);
CREATE INDEX "mentory_commercial_conditions_productCode_active_idx" ON "mentory_commercial_conditions"("productCode","active");
ALTER TABLE "mentory_commercial_conditions" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_conditions" FROM PUBLIC, anon, authenticated;
