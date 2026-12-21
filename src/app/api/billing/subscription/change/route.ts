import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { prisma } from "@/lib/prisma";
import { getStripePriceId, type BillingTerm } from "@/lib/billing/stripe-prices";

const TERMS: BillingTerm[] = ["monthly", "quarterly", "semiannual", "annual"];
const SCHEDULE_MARKER = "hmdl_plan_downgrade";

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured.");
  return new Stripe(key);
}

function getBillingTerm(subscription: Stripe.Subscription): BillingTerm {
  const value = subscription.metadata?.billingTerm;
  return TERMS.includes(value as BillingTerm) ? value as BillingTerm : "monthly";
}

function jsonError(error: string, status = 409, detail?: string) {
  return NextResponse.json({ error, ...(detail ? { detail } : {}) }, { status });
}

async function getOwnedSubscription(guildId: string, userId: string) {
  const guild = await prisma.guild.findUnique({
    where: { id: guildId },
    include: {
      subscriptions: {
        where: {
          status: { in: ["ACTIVE", "TRIALING"] },
          OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: new Date() } }],
        },
        include: { plan: true },
      },
    },
  });
  if (!guild || guild.ownerUserId !== userId) return { error: "GUILD_NOT_OWNED" as const };
  const current = guild.subscriptions.find((item) => item.provider === "stripe" && item.providerSubscriptionId);
  if (!current?.providerSubscriptionId) return { error: "ACTIVE_STRIPE_GUILD_SUBSCRIPTION_REQUIRED" as const };
  return { guild, current };
}


export async function GET(request: Request) {
  try {
    const user = await getCurrentPlatformUser();
    if (!user) return jsonError("UNAUTHORIZED", 401);
    const guildId = new URL(request.url).searchParams.get("guildId")?.trim();
    if (!guildId) return jsonError("GUILD_ID_REQUIRED", 400);
    const owned = await getOwnedSubscription(guildId, user.id);
    if ("error" in owned && typeof owned.error === "string") {
      return jsonError(owned.error, owned.error === "GUILD_NOT_OWNED" ? 403 : 409);
    }
    const subscriptionId = owned.current.providerSubscriptionId;
    if (typeof subscriptionId !== "string" || subscriptionId.length === 0) {
      return jsonError("ACTIVE_STRIPE_GUILD_SUBSCRIPTION_REQUIRED");
    }
    const stripe = getStripe();
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const scheduleId = typeof subscription.schedule === "string"
      ? subscription.schedule
      : subscription.schedule?.id ?? null;
    if (!scheduleId) return NextResponse.json({ scheduledDowngrade: null });
    const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
    if (schedule.metadata?.hmdlAction !== SCHEDULE_MARKER || schedule.status !== "active") {
      return NextResponse.json({ scheduledDowngrade: null });
    }
    const effectiveAt = schedule.phases[1]?.start_date;
    return NextResponse.json({
      scheduledDowngrade: {
        targetPlanName: schedule.metadata.hmdlTargetPlanName ?? "Basic",
        effectiveAt: effectiveAt ? new Date(effectiveAt * 1000).toISOString() : null,
      },
    });
  } catch (error) {
    console.error("[GUILD PLAN CHANGE STATUS]", error);
    return jsonError("PLAN_CHANGE_STATUS_FAILED", 500);
  }
}

export async function POST(request: Request) {
  let createdScheduleId: string | null = null;
  try {
    const user = await getCurrentPlatformUser();
    if (!user) return jsonError("UNAUTHORIZED", 401);
    const body = await request.json() as { guildId?: string; targetPlanId?: string; action?: "CANCEL_SCHEDULED_DOWNGRADE" };
    if (!body.guildId?.trim()) return jsonError("GUILD_ID_REQUIRED", 400);
    const owned = await getOwnedSubscription(body.guildId, user.id);
    if ("error" in owned && typeof owned.error === "string") {
      return jsonError(owned.error, owned.error === "GUILD_NOT_OWNED" ? 403 : 409);
    }
    const { current } = owned;
    const subscriptionId = current.providerSubscriptionId;
    if (typeof subscriptionId !== "string" || subscriptionId.length === 0) {
      return jsonError("ACTIVE_STRIPE_GUILD_SUBSCRIPTION_REQUIRED");
    }

    const stripe = getStripe();
    const subscription = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["discounts"] });
    if (!["active", "trialing"].includes(subscription.status)) return jsonError("STRIPE_SUBSCRIPTION_NOT_ACTIVE");
    if (subscription.items.data.length !== 1) return jsonError("UNSUPPORTED_SUBSCRIPTION_ITEM_CONFIGURATION");
    if (subscription.discounts.length > 0) return jsonError("PLAN_CHANGE_REQUIRES_DISCOUNT_PRESERVATION_REVIEW");
    const item = subscription.items.data[0];

    const scheduleId = typeof subscription.schedule === "string"
      ? subscription.schedule
      : subscription.schedule?.id ?? null;

    if (body.action === "CANCEL_SCHEDULED_DOWNGRADE") {
      if (!scheduleId) return jsonError("NO_SCHEDULED_DOWNGRADE_FOUND", 404);
      const schedule = await stripe.subscriptionSchedules.retrieve(scheduleId);
      if (schedule.metadata?.hmdlAction !== SCHEDULE_MARKER) return jsonError("SCHEDULE_NOT_MANAGED_BY_HMDL");
      if (schedule.status !== "active") return jsonError("SCHEDULE_NOT_ACTIVE");
      const scheduledTargetPlanId = schedule.metadata.hmdlTargetPlanId;
      const scheduledTargetPlan = scheduledTargetPlanId
        ? await prisma.plan.findFirst({ where: { id: scheduledTargetPlanId, active: true } })
        : null;
      if (!scheduledTargetPlan || scheduledTargetPlan.name.toLowerCase() !== "basic") {
        return jsonError("SCHEDULED_DOWNGRADE_TARGET_INVALID");
      }
      const scheduledTargetPriceId = getStripePriceId(scheduledTargetPlan.name, getBillingTerm(subscription));
      if (!scheduledTargetPriceId) return jsonError("SCHEDULED_DOWNGRADE_PRICE_UNAVAILABLE");
      if (item.price.id === scheduledTargetPriceId) {
        return jsonError("SCHEDULED_DOWNGRADE_ALREADY_EFFECTIVE");
      }
      await stripe.subscriptionSchedules.release(schedule.id);
      return NextResponse.json({ success: true, planChange: "DOWNGRADE_REVERSED" });
    }

    if (!body.targetPlanId?.trim()) return jsonError("TARGET_PLAN_REQUIRED", 400);
    if (current.cancelAtPeriodEnd) return jsonError("REVERSE_CANCELLATION_BEFORE_CHANGING_PLAN");
    if (!["basic", "total"].includes(current.plan.name.toLowerCase())) return jsonError("ONLY_PAID_GUILD_PLANS_CAN_BE_CHANGED");

    const target = await prisma.plan.findFirst({ where: { id: body.targetPlanId, active: true }, include: { modules: true } });
    if (!target || !["basic", "total"].includes(target.name.toLowerCase())) return jsonError("INVALID_TARGET_PLAN", 400);
    if (target.id === current.planId) return NextResponse.json({ success: true, unchanged: true });

    const term = getBillingTerm(subscription);
    const targetPriceId = getStripePriceId(target.name, term);
    if (!targetPriceId) return jsonError("TARGET_PLAN_PRICE_NOT_CONFIGURED_FOR_BILLING_TERM", 500);
    const targetPrice = await stripe.prices.retrieve(targetPriceId);
    if (!targetPrice.active || targetPrice.type !== "recurring" || targetPrice.currency !== item.price.currency || targetPrice.recurring?.interval !== item.price.recurring?.interval || targetPrice.recurring?.interval_count !== item.price.recurring?.interval_count) {
      return jsonError("TARGET_PRICE_INCOMPATIBLE_WITH_CURRENT_BILLING_CYCLE");
    }

    const currentAmount = item.price.unit_amount;
    const targetAmount = targetPrice.unit_amount;
    if (currentAmount == null || targetAmount == null) return jsonError("UNSUPPORTED_CUSTOM_OR_METERED_PRICE");
    const quantity = item.quantity ?? 1;

    const currentPlanName = current.plan.name.toLowerCase();
    const targetPlanName = target.name.toLowerCase();
    const isUpgrade = currentPlanName === "basic" && targetPlanName === "total";
    const isDowngrade = currentPlanName === "total" && targetPlanName === "basic";

    if (!isUpgrade && !isDowngrade) {
      return jsonError("UNSUPPORTED_PLAN_TRANSITION", 400);
    }

    // Plan identity determines the operation. Price amounts are validated as a
    // configuration safeguard, not used to decide whether a change is an upgrade.
    if (isUpgrade && targetAmount <= currentAmount) {
      return jsonError("UPGRADE_PRICE_MUST_EXCEED_CURRENT_PRICE", 409);
    }
    if (isDowngrade && targetAmount >= currentAmount) {
      return jsonError("DOWNGRADE_PRICE_MUST_BE_BELOW_CURRENT_PRICE", 409);
    }

    if (isUpgrade) {
      if (scheduleId) return jsonError("REVERSE_OR_REMOVE_EXISTING_SUBSCRIPTION_SCHEDULE_FIRST");
      const updated = await stripe.subscriptions.update(subscription.id, {
        items: [{ id: item.id, price: targetPriceId, quantity }],
        proration_behavior: "always_invoice",
        metadata: { ...subscription.metadata, planId: target.id, billingTerm: term },
      });
      if (!["active", "trialing"].includes(updated.status) || updated.items.data[0]?.price.id !== targetPriceId) return jsonError("STRIPE_PLAN_CHANGE_NOT_CONFIRMED", 502);
      return NextResponse.json({ success: true, planChange: "IMMEDIATE", planName: target.name, message: "Stripe confirmed the upgrade. Guild entitlements will update through the subscription webhook." });
    }

    if (scheduleId) return jsonError("SUBSCRIPTION_ALREADY_HAS_A_SCHEDULE");

    // Only schedule a downgrade for a plain recurring subscription. The schedule
    // must not silently drop taxes, discounts, trials, metered usage or add-ons.
    if (subscription.automatic_tax?.enabled || subscription.default_tax_rates?.length || item.tax_rates?.length ||
        subscription.billing_thresholds || subscription.pending_update || subscription.trial_end ||
        subscription.application_fee_percent != null || subscription.transfer_data ||
        subscription.on_behalf_of || subscription.pause_collection) {
      return jsonError("UNSUPPORTED_SUBSCRIPTION_CONFIGURATION_FOR_SCHEDULED_DOWNGRADE");
    }

    const periodEnd = item.current_period_end;
    if (!periodEnd || periodEnd <= Math.floor(Date.now() / 1000)) return jsonError("CURRENT_BILLING_PERIOD_END_UNAVAILABLE");

    const created = await stripe.subscriptionSchedules.create({
      from_subscription: subscription.id,
      metadata: { hmdlAction: SCHEDULE_MARKER, hmdlTargetPlanId: target.id, hmdlTargetPlanName: target.name },
    });
    createdScheduleId = created.id;
    const schedule = await stripe.subscriptionSchedules.retrieve(created.id);
    const phase = schedule.phases[0];
    if (!phase || phase.end_date !== periodEnd || phase.items.length !== 1) {
      await stripe.subscriptionSchedules.release(created.id);
      createdScheduleId = null;
      return jsonError("STRIPE_SCHEDULE_CURRENT_PHASE_MISMATCH");
    }
    const phaseItem = phase.items[0];
    const phasePriceId = typeof phaseItem.price === "string" ? phaseItem.price : phaseItem.price.id;
    if (phasePriceId !== item.price.id || (phaseItem.quantity ?? 1) !== quantity) {
      await stripe.subscriptionSchedules.release(created.id);
      createdScheduleId = null;
      return jsonError("STRIPE_SCHEDULE_CURRENT_PRICE_MISMATCH");
    }

    await stripe.subscriptionSchedules.update(created.id, {
      end_behavior: "release",
      proration_behavior: "none",
      phases: [
        {
          start_date: phase.start_date,
          end_date: periodEnd,
          items: [{ price: item.price.id, quantity }],
          proration_behavior: "none",
        },
        {
          start_date: periodEnd,
          iterations: 1,
          items: [{ price: targetPriceId, quantity }],
          proration_behavior: "none",
          metadata: { planId: target.id, billingTerm: term },
        },
      ],
      metadata: { hmdlAction: SCHEDULE_MARKER, hmdlTargetPlanId: target.id, hmdlTargetPlanName: target.name },
    });
    createdScheduleId = null;
    return NextResponse.json({
      success: true,
      planChange: "SCHEDULED",
      planName: target.name,
      effectiveAt: new Date(periodEnd * 1000).toISOString(),
      message: "The current plan remains active until renewal. The downgrade will take effect at the end of the current billing period.",
    });
  } catch (error) {
    if (createdScheduleId) {
      try { await getStripe().subscriptionSchedules.release(createdScheduleId); } catch (releaseError) {
        console.error("[BILLING SCHEDULE CLEANUP]", releaseError);
      }
    }
    console.error("[BILLING PLAN CHANGE]", error);
    return jsonError("PLAN_CHANGE_FAILED", 500);
  }
}
