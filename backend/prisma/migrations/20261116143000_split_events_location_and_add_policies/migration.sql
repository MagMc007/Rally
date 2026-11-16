-- AlterTable: Add venue, city, and policies to events
ALTER TABLE "events" ADD COLUMN "venue" VARCHAR(255);
ALTER TABLE "events" ADD COLUMN "city" VARCHAR(100);
ALTER TABLE "events" ADD COLUMN "policies" TEXT;

-- Data Migration: Backfill venue and city from existing location field
UPDATE "events"
SET 
  "city" = CASE 
    WHEN position(',' in "location") > 0 THEN trim(substring("location" from '[^,]+$'))
    ELSE 'Addis Ababa'
  END,
  "venue" = CASE 
    WHEN position(',' in "location") > 0 THEN trim(substring("location" from '^(.*),[^,]+$'))
    ELSE "location"
  END
WHERE "venue" IS NULL OR "city" IS NULL;

-- Enforce NOT NULL constraints on normalized location fields
ALTER TABLE "events" ALTER COLUMN "venue" SET NOT NULL;
ALTER TABLE "events" ALTER COLUMN "city" SET NOT NULL;

-- Drop old location index and column
DROP INDEX IF EXISTS "events_location_idx";
ALTER TABLE "events" DROP COLUMN "location";

-- Create indexes for the new normalized fields
CREATE INDEX "events_city_idx" ON "events"("city");
CREATE INDEX "events_venue_idx" ON "events"("venue");

