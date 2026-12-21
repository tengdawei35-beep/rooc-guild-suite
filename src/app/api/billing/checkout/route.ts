import { NextResponse } from "next/server";
import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { prisma } from "@/lib/prisma";
import { stripePaymentProvider } from "@/lib/payments/stripe";
import { isGameType } from "@/lib/games";
import { canStartPaidGuildCheckout } from "@/lib/billing/complimentary-conversion";
import { getStripePriceId, type BillingTerm } from "@/lib/billing/stripe-prices";


export async function POST(request: Request) {
  try {
    const user = await getCurrentPlatformUser(); if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
    const body = await request.json() as { planId?: string; guildId?: string; guildName?: string; discordGuildId?: string; gameType?: unknown; billingTerm?: BillingTerm };

    const planId = body.planId?.trim(); const guildId = body.guildId?.trim(); const guildName = body.guildName?.trim(); const discordGuildId = body.discordGuildId?.trim();
    const billingTerm: BillingTerm = body.billingTerm && ["monthly", "quarterly", "semiannual", "annual"].includes(body.billingTerm) ? body.billingTerm : "monthly";
    if (!planId) return NextResponse.json({ error: "PLAN_REQUIRED" }, { status: 400 });
    const plan = await prisma.plan.findFirst({ where: { id: planId, active: true }, include: { modules: true } });
    if (!plan) return NextResponse.json({ error: "INVALID_PLAN" }, { status: 400 });
    const isCasualPlan = plan.name.toLowerCase() === "casual";
    if (isCasualPlan) return NextResponse.json({ error: "CASUAL_USES_FREE_ACTIVATION" }, { status: 400 });

    let onboarding: { guildName: string; discordGuildId: string; gameType: "ROOC" | "RO3" } | undefined;
    if (guildId) {
      const guild = await prisma.guild.findUnique({ where: { id: guildId }, include: { subscriptions: { where: { status: { in: ["ACTIVE", "TRIALING"] }, OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: new Date() } }] }, select: { id: true, provider: true } } } });
      if (!guild || guild.ownerUserId !== user.id) return NextResponse.json({ error: "GUILD_NOT_OWNED" }, { status: 403 });
      if (!canStartPaidGuildCheckout(guild.subscriptions)) return NextResponse.json({ error: "GUILD_ALREADY_SUBSCRIBED" }, { status: 409 });
      onboarding = { guildName: guild.name, discordGuildId: guild.discordGuildId, gameType: guild.gameType };
    } else {
      if (!guildName || !discordGuildId || !isGameType(body.gameType)) return NextResponse.json({ error: "PLAN_GUILD_DETAILS_AND_GAME_REQUIRED" }, { status: 400 });
      if (guildName.length < 2 || guildName.length > 100) return NextResponse.json({ error: "INVALID_GUILD_NAME" }, { status: 400 });
      if (!/^\d{17,20}$/.test(discordGuildId)) return NextResponse.json({ error: "INVALID_DISCORD_GUILD_ID" }, { status: 400 });
      if (await prisma.guild.findUnique({ where: { discordGuildId } })) return NextResponse.json({ error: "DISCORD_GUILD_ALREADY_REGISTERED" }, { status: 409 });
      onboarding = { guildName, discordGuildId, gameType: body.gameType };
    }

    const stripePriceId = getStripePriceId(plan.name, billingTerm);
    if (!stripePriceId) return NextResponse.json({ error: `STRIPE_PRICE_NOT_CONFIGURED_FOR_PLAN_AND_TERM:${plan.name}:${billingTerm}` }, { status: 500 });
    const appUrl = process.env.APP_URL ?? new URL(request.url).origin;
    const session = await stripePaymentProvider.createCheckout({ ...(guildId ? { guildId } : {}), planId, stripePriceId, billingTerm, customer: { discordUserId: user.discordId, username: user.username }, onboarding, successUrl: `${appUrl}/billing/success?session_id={CHECKOUT_SESSION_ID}`, cancelUrl: `${appUrl}/billing/new?canceled=1` });
    return NextResponse.json({ checkoutUrl: session.url, sessionId: session.id });
  } catch (error) { console.error("[BILLING CHECKOUT]", error); return NextResponse.json({ error: "CHECKOUT_FAILED" }, { status: 500 }); }
}
