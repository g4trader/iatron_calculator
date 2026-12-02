CREATE TABLE "mentory_commercial_products" (
 "code" TEXT PRIMARY KEY, "name" TEXT NOT NULL, "description" TEXT,
 "accessMonths" INTEGER NOT NULL CHECK ("accessMonths" > 0),
 "currency" TEXT NOT NULL DEFAULT 'BRL' CHECK ("currency" = 'BRL'),
 "active" BOOLEAN NOT NULL DEFAULT true,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "mentory_commercial_prices" (
 "productCode" TEXT NOT NULL REFERENCES "mentory_commercial_products"("code") ON DELETE RESTRICT ON UPDATE CASCADE,
 "version" INTEGER NOT NULL CHECK ("version" > 0),
 "amountCents" INTEGER NOT NULL CHECK ("amountCents" > 0),
 "effectiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("productCode","version")
);
CREATE TABLE "mentory_commercial_offers" (
 "code" TEXT NOT NULL, "version" INTEGER NOT NULL CHECK ("version" > 0),
 "productCode" TEXT NOT NULL, "priceVersion" INTEGER NOT NULL,
 "amountCents" INTEGER NOT NULL CHECK ("amountCents" >= 0),
 "startsAt" TIMESTAMP(3), "endsAt" TIMESTAMP(3),
 "active" BOOLEAN NOT NULL DEFAULT false,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("code","version"),
 FOREIGN KEY ("productCode","priceVersion") REFERENCES "mentory_commercial_prices"("productCode","version") ON DELETE RESTRICT ON UPDATE CASCADE,
 CHECK ("endsAt" IS NULL OR "startsAt" IS NULL OR "endsAt" > "startsAt")
);
CREATE INDEX "mentory_commercial_offers_productCode_priceVersion_idx" ON "mentory_commercial_offers"("productCode","priceVersion");
ALTER TABLE "mentory_commercial_products" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_commercial_prices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_commercial_offers" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "mentory_commercial_products","mentory_commercial_prices","mentory_commercial_offers" FROM PUBLIC, anon, authenticated;
INSERT INTO "mentory_commercial_products" ("code","name","accessMonths","updatedAt") VALUES ('MENTORY','Ped Expert Mentory',6,CURRENT_TIMESTAMP);
INSERT INTO "mentory_commercial_prices" ("productCode","version","amountCents") VALUES ('MENTORY',1,600000);
INSERT INTO "mentory_commercial_offers" ("code","version","productCode","priceVersion","amountCents","active") VALUES ('MENTORY_LAUNCH',1,'MENTORY',1,360000,true);
