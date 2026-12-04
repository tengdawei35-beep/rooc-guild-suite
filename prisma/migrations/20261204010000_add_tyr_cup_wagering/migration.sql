CREATE TYPE "TyrBracket" AS ENUM ('A', 'B');
CREATE TYPE "TyrCurrency" AS ENUM ('PHP', 'IDR', 'MYR', 'USD');
CREATE TYPE "TyrMatchStatus" AS ENUM ('OPEN', 'CLOSED', 'SETTLED');
CREATE TYPE "TyrWagerStatus" AS ENUM ('ACTIVE', 'VOIDED', 'SETTLED');

CREATE TABLE "TyrCupTeam" (
  "id" TEXT NOT NULL,
  "bracket" "TyrBracket" NOT NULL,
  "name" TEXT NOT NULL,
  "seed" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TyrCupTeam_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TyrCupTeam_bracket_seed_key" ON "TyrCupTeam"("bracket", "seed");
CREATE INDEX "TyrCupTeam_bracket_name_idx" ON "TyrCupTeam"("bracket", "name");

CREATE TABLE "TyrCupMatch" (
  "id" TEXT NOT NULL,
  "bracket" "TyrBracket" NOT NULL,
  "round" INTEGER NOT NULL,
  "matchNumber" INTEGER NOT NULL,
  "teamAId" TEXT,
  "teamBId" TEXT,
  "winnerTeamId" TEXT,
  "status" "TyrMatchStatus" NOT NULL DEFAULT 'OPEN',
  "finalOdds" JSONB,
  "closedAt" TIMESTAMP(3),
  "settledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TyrCupMatch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TyrCupMatch_bracket_round_matchNumber_key" ON "TyrCupMatch"("bracket", "round", "matchNumber");
CREATE INDEX "TyrCupMatch_bracket_round_matchNumber_idx" ON "TyrCupMatch"("bracket", "round", "matchNumber");
CREATE INDEX "TyrCupMatch_status_idx" ON "TyrCupMatch"("status");
ALTER TABLE "TyrCupMatch" ADD CONSTRAINT "TyrCupMatch_teamAId_fkey" FOREIGN KEY ("teamAId") REFERENCES "TyrCupTeam"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TyrCupMatch" ADD CONSTRAINT "TyrCupMatch_teamBId_fkey" FOREIGN KEY ("teamBId") REFERENCES "TyrCupTeam"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "TyrCupMatch" ADD CONSTRAINT "TyrCupMatch_winnerTeamId_fkey" FOREIGN KEY ("winnerTeamId") REFERENCES "TyrCupTeam"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "TyrCupWager" (
  "id" TEXT NOT NULL,
  "matchId" TEXT NOT NULL,
  "selectionTeamId" TEXT NOT NULL,
  "discordId" TEXT NOT NULL,
  "amount" DECIMAL(20,4) NOT NULL,
  "currency" "TyrCurrency" NOT NULL,
  "status" "TyrWagerStatus" NOT NULL DEFAULT 'ACTIVE',
  "closingOdds" DECIMAL(12,6),
  "payout" DECIMAL(20,4),
  "enteredByDiscordId" TEXT NOT NULL,
  "voidedAt" TIMESTAMP(3),
  "settledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TyrCupWager_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TyrCupWager_matchId_currency_status_idx" ON "TyrCupWager"("matchId", "currency", "status");
CREATE INDEX "TyrCupWager_discordId_createdAt_idx" ON "TyrCupWager"("discordId", "createdAt");
CREATE INDEX "TyrCupWager_selectionTeamId_idx" ON "TyrCupWager"("selectionTeamId");
ALTER TABLE "TyrCupWager" ADD CONSTRAINT "TyrCupWager_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "TyrCupMatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TyrCupWager" ADD CONSTRAINT "TyrCupWager_selectionTeamId_fkey" FOREIGN KEY ("selectionTeamId") REFERENCES "TyrCupTeam"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
