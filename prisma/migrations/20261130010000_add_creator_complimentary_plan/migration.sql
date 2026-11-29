ALTER TABLE "PlatformGuildCreator"
ADD COLUMN "complimentaryPlanId" TEXT;

CREATE INDEX "PlatformGuildCreator_complimentaryPlanId_idx"
ON "PlatformGuildCreator"("complimentaryPlanId");

ALTER TABLE "PlatformGuildCreator"
ADD CONSTRAINT "PlatformGuildCreator_complimentaryPlanId_fkey"
FOREIGN KEY ("complimentaryPlanId") REFERENCES "Plan"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
