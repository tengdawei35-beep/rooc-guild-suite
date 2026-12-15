import { NextResponse } from "next/server";
import { getCurrentAuth } from "@/lib/auth";
import { hasGuildModule, isRoocGuild, RESOURCE_SUITE_MODULE } from "@/lib/auth/modules";
import { prisma } from "@/lib/prisma";

async function authorize() {
  const auth = await getCurrentAuth();
  if (!auth) return { response: NextResponse.json({ error: "Authentication required." }, { status: 401 }) } as const;
  if (!(await isRoocGuild(auth.guild.id))) return { response: NextResponse.json({ error: "Bidding rotation preferences are only available to ROOC guilds." }, { status: 409 }) } as const;
  if (!(await hasGuildModule(auth.guild.id, RESOURCE_SUITE_MODULE))) return { response: NextResponse.json({ error: "The Resource Suite is not enabled for this guild." }, { status: 403 }) } as const;
  const member = await prisma.guildMember.findFirst({
    where: { guildId: auth.guild.id, active: true, OR: [{ userId: auth.user.id }, { discordUserId: auth.user.discordId }] },
    select: { id: true, characterName: true },
  });
  if (!member) return { response: NextResponse.json({ error: "Your account is not linked to an active guild character." }, { status: 403 }) } as const;
  return { auth, member } as const;
}

export async function GET() {
  try {
    const access = await authorize();
    if ("response" in access) return access.response;
    const [resources, preferences] = await Promise.all([
      prisma.resource.findMany({ where: { guildId: access.auth.guild.id, active: true }, orderBy: [{ type: "asc" }, { name: "asc" }], select: { id: true, name: true, type: true } }),
      prisma.roocResourceRotationPreference.findMany({ where: { memberId: access.member.id, optedIn: false }, select: { resourceId: true } }),
    ]);
    const optedOut = new Set(preferences.map((item) => item.resourceId));
    return NextResponse.json({
      member: access.member,
      resources: resources.map((resource) => ({ ...resource, optedIn: !optedOut.has(resource.id) })),
    });
  } catch (error) {
    console.error("[ROOC ROTATION PREFERENCES GET]", error);
    return NextResponse.json({ error: "Failed to load your bidding rotation preferences." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const access = await authorize();
    if ("response" in access) return access.response;
    if (!access.auth.subscriptionActive) return NextResponse.json({ error: "This guild is read-only until its subscription is renewed." }, { status: 403 });
    const body = await request.json() as { resourceId?: unknown; optedIn?: unknown };
    if (typeof body.resourceId !== "string" || typeof body.optedIn !== "boolean") {
      return NextResponse.json({ error: "A resource and opt-in state are required." }, { status: 400 });
    }
    const resource = await prisma.resource.findFirst({
      where: { id: body.resourceId, guildId: access.auth.guild.id, active: true },
      select: { id: true },
    });
    if (!resource) return NextResponse.json({ error: "Resource not found or inactive." }, { status: 404 });

    if (body.optedIn) {
      // No preference row means opted in. Delete an opt-out row to restore the
      // default state and keep the table limited to explicit opt-outs.
      await prisma.roocResourceRotationPreference.deleteMany({
        where: { memberId: access.member.id, resourceId: resource.id },
      });
    } else {
      await prisma.roocResourceRotationPreference.upsert({
        where: { memberId_resourceId: { memberId: access.member.id, resourceId: resource.id } },
        create: { memberId: access.member.id, resourceId: resource.id, optedIn: false },
        update: { optedIn: false },
      });
    }
    return NextResponse.json({ success: true, resourceId: resource.id, optedIn: body.optedIn });
  } catch (error) {
    console.error("[ROOC ROTATION PREFERENCES POST]", error);
    return NextResponse.json({ error: "Failed to update your bidding rotation preference." }, { status: 500 });
  }
}
