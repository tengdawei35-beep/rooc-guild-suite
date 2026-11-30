import { NextResponse } from "next/server";

import {
  getCurrentAuth,
} from "@/lib/auth";
import { getCurrentPlatformUser } from "@/lib/auth/platform";

export async function GET() {
  const auth =
    await getCurrentAuth();

  if (!auth) {
    return NextResponse.json(
      {
        authenticated: false,
      },
      {
        status: 401,
      }
    );
  }

  const platformUser = await getCurrentPlatformUser();

  return NextResponse.json({
    authenticated: true,
    isPlatformAdmin: platformUser?.id === auth.user.id,

    user: {
      id:
        auth.user.id,

      discordId:
        auth.user.discordId,

      username:
        auth.user.username,

      avatarUrl:
        auth.user.avatarUrl,
    },

    guild: {
      id:
        auth.guild.id,

      discordGuildId:
        auth.guild.discordGuildId,

      name:
        auth.guild.name,
    },

    role:
      auth.role,
    originalRole: auth.originalRole,
    readOnly: !auth.subscriptionActive,
  });
}