import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { prisma } from "@/lib/prisma";
import { stripePaymentProvider } from "@/lib/payments/stripe";

export async function POST(request: Request) {
  try {
    const user = await getCurrentPlatformUser();
    if (!user) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });

    const body = await request.json() as { guildId?: string; cancelAtPeriodEnd?: boolean };
    const guildId = body.guildId?.trim();
    if (!guildId || typeof body.cancelAtPeriodEnd !== "boolean") {
      return NextResponse.json({ error: "GUILD_AND_CANCELLATION_ACTION_REQUIRED" }, { status: 400 });
    }

    const guild = await prisma.guild.findUnique({
      where: { id: guildId },
      select: { id: true, ownerUserId: true },
    });
    if (!guild || guild.ownerUserId !== user.id) {
      return NextResponse.json({ error: "GUILD_NOT_OWNED" }, { status: 403 });
    }

    const now = new Date();
    const subscription = await prisma.guildSubscription.findFirst({
      where: {
        guildId,
        provider: "stripe",
        providerSubscriptionId: { not: null },
        status: { in: ["ACTIVE", "TRIALING"] },
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, providerSubscriptionId: true },
    });
    if (!subscription?.providerSubscriptionId) {
      return NextResponse.json({ error: "ACTIVE_STRIPE_SUBSCRIPTION_NOT_FOUND" }, { status: 404 });
    }

    const stripeSubscription = await stripePaymentProvider.getSubscription(subscription.providerSubscriptionId) as Stripe.Subscription;
    const hasSchedule = typeof stripeSubscription.schedule === "string"
      ? Boolean(stripeSubscription.schedule)
      : Boolean(stripeSubscription.schedule?.id);
    if (hasSchedule) {
      return NextResponse.json({ error: "REVERSE_PENDING_PLAN_CHANGE_BEFORE_CANCELLATION" }, { status: 409 });
    }

    const result = await stripePaymentProvider.updateSubscriptionCancellation(
      subscription.providerSubscriptionId,
      body.cancelAtPeriodEnd,
    );

    // Stripe remains authoritative for billing. Persist the confirmed cancellation
    // flag immediately; the webhook will continue reconciling status and periods.
    await prisma.guildSubscription.update({
      where: { id: subscription.id },
      data: { cancelAtPeriodEnd: result.cancelAtPeriodEnd },
    });

    return NextResponse.json({
      success: true,
      cancelAtPeriodEnd: result.cancelAtPeriodEnd,
    });
  } catch (error) {
    console.error("[GUILD SUBSCRIPTION CANCELLATION]", error);
    return NextResponse.json({ error: "SUBSCRIPTION_UPDATE_FAILED" }, { status: 500 });
  }
}
