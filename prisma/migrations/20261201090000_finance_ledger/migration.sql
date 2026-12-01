-- The finance ledger behind /admin/payments.
--
-- Additive only. Two new tables that start empty, and two TEXT columns whose
-- default, 'OWNER', is exactly what every existing booking already was: the
-- owner collected the guest's money and owed the platform its commission. So
-- no existing row changes meaning, and no figure on any page moves at deploy.

-- AlterTable
ALTER TABLE "BookingRequest" ADD COLUMN     "moneyHolder" TEXT NOT NULL DEFAULT 'OWNER';

-- AlterTable
ALTER TABLE "SiteSettings" ADD COLUMN     "bookingMoneyHolder" TEXT NOT NULL DEFAULT 'OWNER';

-- CreateTable
CREATE TABLE "FinanceEntry" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT '',
    "direction" TEXT NOT NULL,
    "amountFils" INTEGER NOT NULL,
    "account" TEXT NOT NULL,
    "toAccount" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "reference" TEXT NOT NULL DEFAULT '',
    "bookingId" TEXT,
    "ownerId" TEXT,
    "createdByEmail" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceAttachment" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinanceAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinanceEntry_date_idx" ON "FinanceEntry"("date");

-- CreateIndex
CREATE INDEX "FinanceEntry_type_date_idx" ON "FinanceEntry"("type", "date");

-- CreateIndex
CREATE INDEX "FinanceEntry_bookingId_idx" ON "FinanceEntry"("bookingId");

-- CreateIndex
CREATE INDEX "FinanceEntry_ownerId_idx" ON "FinanceEntry"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceAttachment_entryId_key" ON "FinanceAttachment"("entryId");

-- AddForeignKey
ALTER TABLE "FinanceEntry" ADD CONSTRAINT "FinanceEntry_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "BookingRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceEntry" ADD CONSTRAINT "FinanceEntry_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "OwnerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceAttachment" ADD CONSTRAINT "FinanceAttachment_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "FinanceEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

