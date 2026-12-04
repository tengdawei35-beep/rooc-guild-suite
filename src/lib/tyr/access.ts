import { prisma } from "@/lib/prisma";
import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { getPlatformAdmin } from "@/lib/platform-admin";

export async function getTyrAccess() {
  const admin = await getPlatformAdmin();
  if (admin) return { role: "ADMIN" as const, user: admin };

  // Tyr Cup operators are platform users; requiring a guild-scoped session
  // incorrectly denies users who signed in through the platform Discord flow.
  const user = await getCurrentPlatformUser();
  if (!user) return null;

  const subAdmin = await prisma.tyrCupSubAdmin.findUnique({
    where: { discordId: user.discordId },
  });
  if (!subAdmin?.active) return null;

  return { role: "SUB_ADMIN" as const, user };
}
