CREATE TABLE "mentory_commercial_compositions" (
 "productCode" TEXT NOT NULL,
 "version" INTEGER NOT NULL CHECK ("version" > 0),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("productCode","version"),
 FOREIGN KEY ("productCode") REFERENCES "mentory_commercial_products"("code") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "mentory_commercial_composition_services" (
 "productCode" TEXT NOT NULL,
 "version" INTEGER NOT NULL,
 "serviceCode" TEXT NOT NULL CHECK ("serviceCode" IN ('MENTORY','PCR','WHATSAPP_CLOSED')),
 PRIMARY KEY ("productCode","version","serviceCode"),
 FOREIGN KEY ("productCode","version") REFERENCES "mentory_commercial_compositions"("productCode","version") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "mentory_commercial_compositions" ("productCode","version") VALUES ('MENTORY',1);
INSERT INTO "mentory_commercial_composition_services" ("productCode","version","serviceCode") VALUES ('MENTORY',1,'MENTORY'),('MENTORY',1,'PCR'),('MENTORY',1,'WHATSAPP_CLOSED');
ALTER TABLE "mentory_commercial_compositions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mentory_commercial_composition_services" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "mentory_commercial_compositions","mentory_commercial_composition_services" FROM PUBLIC, anon, authenticated;
