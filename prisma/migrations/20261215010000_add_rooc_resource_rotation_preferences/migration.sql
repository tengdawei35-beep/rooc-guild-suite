CREATE TABLE "RoocResourceRotationPreference" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "optedIn" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RoocResourceRotationPreference_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RoocResourceRotationPreference_memberId_resourceId_key"
ON "RoocResourceRotationPreference"("memberId", "resourceId");

CREATE INDEX "RoocResourceRotationPreference_resourceId_optedIn_idx"
ON "RoocResourceRotationPreference"("resourceId", "optedIn");

ALTER TABLE "RoocResourceRotationPreference"
ADD CONSTRAINT "RoocResourceRotationPreference_memberId_fkey"
FOREIGN KEY ("memberId") REFERENCES "GuildMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RoocResourceRotationPreference"
ADD CONSTRAINT "RoocResourceRotationPreference_resourceId_fkey"
FOREIGN KEY ("resourceId") REFERENCES "Resource"("id") ON DELETE CASCADE ON UPDATE CASCADE;
