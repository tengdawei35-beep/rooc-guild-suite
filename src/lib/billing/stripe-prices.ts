export type BillingTerm = "monthly" | "quarterly" | "semiannual" | "annual";

const BILLING_TERMS: Record<BillingTerm, string> = {
  monthly: "MONTHLY",
  quarterly: "3_MONTH",
  semiannual: "6_MONTH",
  annual: "YEARLY",
};

// Stripe Price IDs are identifiers, not credentials. Keep the test catalog here
// so Preview deployments can exercise billing without manually duplicating
// these values in Vercel. Production always resolves prices from its live env.
const PREVIEW_TEST_PRICE_IDS: Record<"BASIC" | "TOTAL", Record<BillingTerm, string>> = {
  BASIC: {
    monthly: "price_1UpAOmPF5TUHEa61HKuFYUR3",
    quarterly: "price_1UpAP7PF5TUHEa61ZSU0xE3b",
    semiannual: "price_1UpAQ4PF5TUHEa61L6umBqJA",
    annual: "price_1UpAQlPF5TUHEa612NOsciSb",
  },
  TOTAL: {
    monthly: "price_1UpAUvPF5TUHEa61eGxy6zw3",
    quarterly: "price_1UpAV9PF5TUHEa61E2wAupDe",
    semiannual: "price_1UpAViPF5TUHEa61PUnJQhDy",
    annual: "price_1UpAVyPF5TUHEa61SwQSuhi1",
  },
};

export function getStripePriceId(planName: string, billingTerm: BillingTerm) {
  const normalized = planName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_");

  if (
    process.env.VERCEL_ENV === "preview" &&
    (normalized === "BASIC" || normalized === "TOTAL")
  ) {
    return PREVIEW_TEST_PRICE_IDS[normalized][billingTerm];
  }

  const term = BILLING_TERMS[billingTerm];
  return [
    process.env[`STRIPE_PRICE_${normalized}_${term}`],
    process.env[`${normalized}_PRICE_${term}`],
    process.env[`${normalized}_${term}_PRICE_ID`],
    billingTerm === "monthly" ? process.env[`STRIPE_PRICE_${normalized}`] : undefined,
    billingTerm === "monthly" ? process.env[`${normalized}_PRICE_ID`] : undefined,
  ].find((value): value is string => Boolean(value));
}

export function getPlanNameForStripePriceId(priceId: string): string | null {
  for (const planName of ["Basic", "Total"]) {
    for (const term of Object.keys(BILLING_TERMS) as BillingTerm[]) {
      if (getStripePriceId(planName, term) === priceId) return planName;
    }
  }
  return null;
}
