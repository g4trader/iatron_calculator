ALTER TABLE "mentory_commercial_composition_services"
 ADD COLUMN "durationMode" TEXT NOT NULL DEFAULT 'UNCONFIGURED',
 ADD COLUMN "durationMonths" INTEGER,
 ADD CONSTRAINT "mentory_service_duration_check" CHECK (
 ("durationMode" IN ('UNCONFIGURED','FOLLOW_PRODUCT') AND "durationMonths" IS NULL)
 OR ("durationMode" = 'FIXED_MONTHS' AND "durationMonths" IS NOT NULL AND "durationMonths" BETWEEN 1 AND 120)
 );
UPDATE "mentory_commercial_composition_services" SET "durationMode"='FOLLOW_PRODUCT' WHERE "productCode"='MENTORY' AND "version"=1 AND "serviceCode"='MENTORY';
