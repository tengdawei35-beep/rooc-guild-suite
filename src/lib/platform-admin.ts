import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { getActiveImpersonation } from "@/lib/impersonation";

function getConfiguredAdminDiscordIds() {
  const configured = [
    process.env.PLATFORM_ADMIN_DISCORD_ID,
    process.env.ADMIN_DISCORD_USER_IDS,
  ]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(",");

  return new Set(
    configured
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
  );
}

export async function getOriginalPlatformAdmin() {
  // Platform sign-in issues rooc_platform_session. Do not rely on the
  // legacy guild-scoped rooc_session cookie for platform-level permissions.
  const user = await getCurrentPlatformUser();

  if (!user || !getConfiguredAdminDiscordIds().has(user.discordId)) {
    return null;
  }

  return user;
}

export async function getPlatformAdmin() {
  if (await getActiveImpersonation()) return null;
  return getOriginalPlatformAdmin();
}

export async function requirePlatformAdmin() {
  const user = await getPlatformAdmin();

  if (!user) {
    throw new Error("PLATFORM_ADMIN_REQUIRED");
  }

  return user;
}
