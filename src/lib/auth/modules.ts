import { prisma } from "@/lib/prisma";
import type { SaaSModule } from "@/generated/prisma/client";

export const RESOURCE_SUITE_MODULE: SaaSModule = "RESOURCE_SUITE";
export const ADVANCED_ANALYTICS_MODULE: SaaSModule = "ADVANCED_ANALYTICS";
export const BUILD_QUALITY_ANALYSIS_MODULE: SaaSModule = "BUILD_QUALITY_ANALYSIS";
export const COMBAT_SIMULATOR_MODULE: SaaSModule = "COMBAT_SIMULATOR";

const ACTIVE_SUBSCRIPTION_STATUSES = ["ACTIVE", "TRIALING"] as const;

/**
 * Resolve entitlements from the active subscription's PlanModule rows.
 * GuildModuleEntitlement remains a synchronized compatibility/cache table,
 * not an independent grant source for paid modules.
 */
export async function hasGuildEntitlement(guildId: string, entitlement: SaaSModule): Promise<boolean> {
  if (entitlement === "CORE") return true;
  const now = new Date();
  const subscription = await prisma.guildSubscription.findFirst({
    where: {
      guildId,
      status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] },
      OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
      plan: { modules: { some: { module: entitlement } } },
    },
    select: { id: true },
  });
  return subscription !== null;
}

export const hasGuildModule = hasGuildEntitlement;

export async function requireGuildModule(guildId: string, module: SaaSModule) {
  if (!(await hasGuildEntitlement(guildId, module))) throw new Error("MODULE_NOT_SUBSCRIBED");
  return true;
}

/** Legacy FEATHER/CARD resources and allocation are ROOC-specific. */
export async function isRoocGuild(guildId: string): Promise<boolean> {
  const guild = await prisma.guild.findUnique({ where: { id: guildId }, select: { gameType: true } });
  return guild?.gameType === "ROOC";
}
