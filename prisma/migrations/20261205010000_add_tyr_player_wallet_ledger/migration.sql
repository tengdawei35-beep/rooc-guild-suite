ALTER TABLE "TyrCupWager"
ADD COLUMN "walletFunded" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "TyrCupWallet" (
  "id" TEXT NOT NULL,
  "discordId" TEXT NOT NULL,
  "currency" "TyrCurrency" NOT NULL,
  "balance" DECIMAL(20,4) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TyrCupWallet_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TyrCupWalletTransaction" (
  "id" TEXT NOT NULL,
  "walletId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "amount" DECIMAL(20,4) NOT NULL,
  "balanceAfter" DECIMAL(20,4) NOT NULL,
  "reason" TEXT NOT NULL,
  "referenceWagerId" TEXT,
  "performedByDiscordId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TyrCupWalletTransaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TyrCupWallet_discordId_currency_key" ON "TyrCupWallet"("discordId", "currency");
CREATE INDEX "TyrCupWallet_discordId_idx" ON "TyrCupWallet"("discordId");
CREATE UNIQUE INDEX "TyrCupWalletTransaction_referenceWagerId_key" ON "TyrCupWalletTransaction"("referenceWagerId");
CREATE INDEX "TyrCupWalletTransaction_walletId_createdAt_idx" ON "TyrCupWalletTransaction"("walletId", "createdAt");
ALTER TABLE "TyrCupWalletTransaction" ADD CONSTRAINT "TyrCupWalletTransaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "TyrCupWallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
