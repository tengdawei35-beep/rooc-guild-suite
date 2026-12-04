ALTER TABLE "TyrCupMatch"
  ADD COLUMN "startsAt" TIMESTAMP(3),
  ADD COLUMN "endsAt" TIMESTAMP(3),
  ADD COLUMN "bettingClosesAt" TIMESTAMP(3),
  ADD COLUMN "payoutAt" TIMESTAMP(3);

ALTER TABLE "TyrCupWager"
  ADD COLUMN "transactionFee" DECIMAL(20,4) NOT NULL DEFAULT 0;

CREATE TABLE "TyrCupSubAdmin" (
  "id" TEXT NOT NULL,
  "discordId" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "addedByDiscordId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TyrCupSubAdmin_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TyrCupSubAdmin_discordId_key" ON "TyrCupSubAdmin"("discordId");
CREATE INDEX "TyrCupSubAdmin_active_idx" ON "TyrCupSubAdmin"("active");
