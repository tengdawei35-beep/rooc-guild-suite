export type CheckoutRequest = {
  guildId?: string;
  planId: string;
  stripePriceId: string;
  billingTerm?: "monthly" | "quarterly" | "semiannual" | "annual";
  applyLaunchDiscount?: boolean;
  customer: {
    discordUserId: string;
    username: string;
  };
  onboarding?: {
    guildName: string;
    discordGuildId: string;
    gameType: "ROOC" | "RO3";
  };
  affiliate?: {
    id: string;
    code: string;
    discountPercent: number;
  };
  successUrl: string;
  cancelUrl: string;
};

export type CheckoutSession = { id: string; url: string };

export interface PaymentProvider {
  createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;
  getSubscription(subscriptionId: string): Promise<unknown>;
  createCustomerPortal(customerId: string, returnUrl: string): Promise<{ url: string }>;
  updateSubscriptionCancellation(subscriptionId: string, cancelAtPeriodEnd: boolean): Promise<{ cancelAtPeriodEnd: boolean }>;
  verifyWebhook(payload: string, signature: string): Promise<unknown>;
}
