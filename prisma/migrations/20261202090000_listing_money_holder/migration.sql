-- Who receives the guests' money, chosen per rest house.
--
-- Additive only: NULL means "use the platform's setting", which is what every
-- booking already follows, so no existing listing changes behaviour.

-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "moneyHolder" TEXT;
