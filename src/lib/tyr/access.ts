import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getPlatformAdmin } from "@/lib/platform-admin";

export async function getTyrAccess() {
  const admin = await getPlatformAdmin();
  if (admin) return { role: "ADMIN" as const, user: admin };
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) return null;
  const subAdmin = await prisma.tyrCupSubAdmin.findUnique({ where: { discordId: user.discordId } });
  if (!subAdmin?.active) return null;
  return { role: "SUB_ADMIN" as const, user };
}
