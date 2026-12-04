import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getPlatformAdmin } from "@/lib/platform-admin";

export async function getTyrAccess() {
  const admin = await getPlatformAdmin();
  if (admin) return { role: "ADMIN" as const, user: admin };
  const session = await getSession();
  if (!session) return null;
  const [user, subAdmin] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.userId } }),
    prisma.tyrCupSubAdmin.findFirst({ where: { active: true, discordId: { in: (await prisma.user.findUnique({ where: { id: session.userId }, select: { discordId: true } }))?.discordId ?? "" } } }),
  ]);
  if (!user || !subAdmin || subAdmin.discordId !== user.discordId) return null;
  return { role: "SUB_ADMIN" as const, user };
}
