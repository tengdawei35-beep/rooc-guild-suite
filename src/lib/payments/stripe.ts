import Stripe from "stripe";
import type { CheckoutRequest, CheckoutSession, PaymentProvider } from "./provider";

function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error("STRIPE_SECRET_KEY is not configured.");
  return new Stripe(secretKey);
}

export class StripePaymentProvider implements PaymentProvider {
  async getSubscription(subscriptionId: string): Promise<Stripe.Subscription> { return getStripe().subscriptions.retrieve(subscriptionId); }
  async updateSubscriptionCancellation(subscriptionId: string, cancelAtPeriodEnd: boolean): Promise<{ cancelAtPeriodEnd: boolean }> {
    const subscription = await getStripe().subscriptions.update(subscriptionId, { cancel_at_period_end: cancelAtPeriodEnd });
    return { cancelAtPeriodEnd: subscription.cancel_at_period_end };
  }
  async createCustomerPortal(customerId: string, returnUrl: string): Promise<{ url: string }> {
    const session = await getStripe().billingPortal.sessions.create({ customer: customerId, return_url: returnUrl });
    return { url: session.url };
  }
  async createCheckout(request: CheckoutRequest): Promise<CheckoutSession> {
    const stripe = getStripe();
    const metadata: Record<string, string> = { planId: request.planId, discordUserId: request.customer.discordUserId, billingTerm: request.billingTerm ?? "monthly" };
    if (request.guildId) metadata.guildId = request.guildId;
    if (request.onboarding) { metadata.guildName = request.onboarding.guildName; metadata.discordGuildId = request.onboarding.discordGuildId; metadata.gameType = request.onboarding.gameType; }
    const session = await stripe.checkout.sessions.create({
      mode: "subscription", line_items: [{ price: request.stripePriceId, quantity: 1 }], success_url: request.successUrl, cancel_url: request.cancelUrl,
      client_reference_id: request.guildId ?? request.customer.discordUserId, metadata, subscription_data: { metadata },
    });
    if (!session.url) throw new Error("Stripe did not return a checkout URL.");
    return { id: session.id, url: session.url };
  }
  async verifyWebhook(payload: string, signature: string): Promise<Stripe.Event> {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) throw new Error("STRIPE_WEBHOOK_SECRET is not configured.");
    return getStripe().webhooks.constructEvent(payload, signature, webhookSecret);
  }
}
export const stripePaymentProvider = new StripePaymentProvider();
