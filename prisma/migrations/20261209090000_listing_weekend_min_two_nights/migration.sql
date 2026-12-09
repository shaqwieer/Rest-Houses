-- «الويكند ليلتين على الأقل»: a rest house can refuse a single weekend night.
--
-- Additive only: false keeps today's behaviour, so every existing listing still
-- takes single weekend nights until its owner switches this on.

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "weekendMinTwoNights" BOOLEAN NOT NULL DEFAULT false;
