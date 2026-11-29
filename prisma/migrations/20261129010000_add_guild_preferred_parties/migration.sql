CREATE TABLE "GuildPreferredParty" (
  "id" TEXT NOT NULL,
  "guildId" TEXT NOT NULL,
  "createdByMemberId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "GuildPreferredParty_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GuildPreferredPartyMember" (
  "id" TEXT NOT NULL,
  "partyId" TEXT NOT NULL,
  "memberId" TEXT NOT NULL,
  "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GuildPreferredPartyMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GuildPreferredPartyMember_memberId_key" ON "GuildPreferredPartyMember"("memberId");
CREATE UNIQUE INDEX "GuildPreferredPartyMember_partyId_memberId_key" ON "GuildPreferredPartyMember"("partyId", "memberId");
CREATE INDEX "GuildPreferredParty_guildId_createdAt_idx" ON "GuildPreferredParty"("guildId", "createdAt");
CREATE INDEX "GuildPreferredParty_createdByMemberId_idx" ON "GuildPreferredParty"("createdByMemberId");
CREATE INDEX "GuildPreferredPartyMember_partyId_joinedAt_idx" ON "GuildPreferredPartyMember"("partyId", "joinedAt");

ALTER TABLE "GuildPreferredParty"
  ADD CONSTRAINT "GuildPreferredParty_guildId_fkey"
  FOREIGN KEY ("guildId") REFERENCES "Guild"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuildPreferredParty"
  ADD CONSTRAINT "GuildPreferredParty_createdByMemberId_fkey"
  FOREIGN KEY ("createdByMemberId") REFERENCES "GuildMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuildPreferredPartyMember"
  ADD CONSTRAINT "GuildPreferredPartyMember_partyId_fkey"
  FOREIGN KEY ("partyId") REFERENCES "GuildPreferredParty"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuildPreferredPartyMember"
  ADD CONSTRAINT "GuildPreferredPartyMember_memberId_fkey"
  FOREIGN KEY ("memberId") REFERENCES "GuildMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
