import Link from "next/link";
import { HMDL_MARK } from "@/lib/hmdl-brand";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripePriceId, type BillingTerm } from "@/lib/billing/stripe-prices";

const DISCORD_URL = "https://discord.gg/NrT2RKnh8M";

const moduleDetails: Record<string, { label: string; description: string }> = {
  CORE: {
    label: "Guild management",
    description: "Member roster, roles and everyday guild operations.",
  },
  RESOURCE_SUITE: {
    label: "Resource bidding & allocation",
    description: "Manage resource pools, bidding, rotations and distribution.",
  },
  ADVANCED_ANALYTICS: {
    label: "Advanced analytics",
    description: "Explore guild and member performance insights.",
  },
  BUILD_QUALITY_ANALYSIS: {
    label: "Build quality insights",
    description: "Review member builds and compare key character stats.",
  },
  COMBAT_SIMULATOR: {
    label: "Combat simulator",
    description: "Simulate combat scenarios and compare attacker and defender setups.",
  },
};

const TERMS = [
  { id: "monthly", label: "Monthly", months: 1, days: 30 },
  { id: "quarterly", label: "3 months", months: 3, days: 90 },
  { id: "semiannual", label: "6 months", months: 6, days: 180 },
  { id: "annual", label: "Annual", months: 12, days: 365 },
] as const;

function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  return secretKey ? new Stripe(secretKey) : null;
}

async function getDisplayPrices(planName: string) {
  if (planName.trim().toLowerCase() === "casual") {
    return { currency: "myr", prices: Object.fromEntries(TERMS.map((term) => [term.id, 0])) };
  }

  const stripe = getStripe();
  if (!stripe) {
    return { currency: null as string | null, prices: Object.fromEntries(TERMS.map((term) => [term.id, null as number | null])) };
  }

  const entries = await Promise.all(
    TERMS.map(async (term) => {
      const priceId = getStripePriceId(planName, term.id as BillingTerm);
      if (!priceId) return [term.id, null] as const;
      try {
        const price = await stripe.prices.retrieve(priceId, { expand: ["currency_options"] });
        const preferredCurrency = price.currency_options?.myr;
        return [term.id, { amount: preferredCurrency?.unit_amount ?? price.unit_amount, currency: preferredCurrency ? "myr" : price.currency }] as const;
      } catch (error) {
        console.error(`[PRICING] Failed to retrieve ${planName} ${term.id} Stripe price`, error);
        return [term.id, null] as const;
      }
    }),
  );

  const resolved = entries.filter(([, value]) => value?.amount != null).map(([, value]) => value!);
  const currency = resolved[0]?.currency ?? null;
  return {
    currency,
    prices: Object.fromEntries(entries.map(([id, value]) => [id, value?.amount ?? null])),
  };
}

export default async function PricingPage() {
  const plans = await prisma.plan.findMany({
    where: { active: true },
    include: { modules: true },
    orderBy: [{ priceCents: "asc" }, { name: "asc" }],
  });

  const planOrder = ["casual", "basic", "total"];
  plans.sort((a, b) => planOrder.indexOf(a.name.trim().toLowerCase()) - planOrder.indexOf(b.name.trim().toLowerCase()));

  const planPrices = await Promise.all(
    plans.map(async (plan) => ({
      plan,
      pricing: await getDisplayPrices(plan.name),
    })),
  );

  return (
    <main className="hmdl-pricing-workspace min-h-screen bg-zinc-950 px-4 py-7 text-white sm:px-6 sm:py-9">
      <div className="hmdl-page mx-auto max-w-6xl">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
            <img src={HMDL_MARK} alt="" className="h-10 w-10 rounded-lg object-contain" />
            <span>HMDL</span>
          </Link>
          <nav aria-label="Main navigation" className="flex items-center gap-4 text-sm">
            <Link href="/login" className="text-zinc-400 transition hover:text-white">Login</Link>
            <a href={DISCORD_URL} target="_blank" rel="noreferrer" className="text-zinc-400 transition hover:text-white">Discord ↗</a>
          </nav>
        </header>

        <section className="mx-auto mt-10 max-w-2xl text-center sm:mt-12">
          <img src={HMDL_MARK} alt="" aria-hidden="true" className="mx-auto mb-4 h-20 w-20 object-contain" />
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-300/70">Heimdall · Guild Management Suite</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">The right tools for your guild.</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-zinc-400 sm:text-base">
            Start with free essentials, then upgrade when your guild needs more.
          </p>
        </section>

        {planPrices.length === 0 ? (
          <section className="mx-auto mt-10 max-w-2xl rounded-xl border border-zinc-800 bg-zinc-900 p-7 text-center text-sm text-zinc-400">
            Plans are being prepared. Join the HMDL Discord for updates.
          </section>
        ) : (
          <section aria-label="Available plans" className="mx-auto mt-9 grid max-w-6xl items-stretch gap-4 md:grid-cols-2 xl:grid-cols-3">
            {planPrices.map(({ plan, pricing }) => {
              const prices = pricing.prices;
              const displayCurrency = pricing.currency ?? plan.currency;
              const normalizedName = plan.name.trim().toLowerCase();
              const isFree = normalizedName === "casual";
              const isTotal = normalizedName === "total";
              const monthlyPrice = prices.monthly;

              return (
                <article
                  key={plan.id}
                  className={`flex h-full flex-col rounded-xl border p-5 sm:p-6 ${isTotal ? "border-amber-300/40 bg-zinc-900 shadow-lg shadow-black/20" : "border-zinc-800 bg-zinc-950"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold tracking-tight">{plan.name}</h2>
                      {isTotal && (
                        <span className="mt-2 inline-flex rounded-full border border-amber-300/30 bg-amber-300/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                          Full access
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      {isFree ? (
                        <>
                          <p className="text-2xl font-bold tracking-tight">Free</p>
                          <p className="mt-0.5 text-xs text-zinc-500">Forever</p>
                        </>
                      ) : (
                        <>
                          <p className="text-xl font-bold tracking-tight">
                            {monthlyPrice == null ? "Unavailable" : formatPrice(monthlyPrice, displayCurrency)}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-500">per month</p>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="mt-4 min-h-12 text-sm leading-6 text-zinc-400">
                    {plan.description ?? "Guild management tools for your community."}
                  </p>

                  {isFree ? (
                    <div className="mt-5 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-3">
                      <p className="text-sm font-medium text-emerald-300">Free, forever</p>
                      <p className="mt-1 text-xs leading-5 text-zinc-400">No subscription or billing period required.</p>
                    </div>
                  ) : (
                    <div className="mt-5 border-t border-zinc-800 pt-4">
                      <p className="text-sm font-semibold text-zinc-200">Billing options</p>
                      <p className="mt-1 text-xs text-zinc-500">Choose the term that works for your guild.</p>
                      <div className="mt-3 grid grid-cols-2 gap-2.5">
                        {TERMS.map((term) => {
                          const price = prices[term.id];
                          const monthlyEquivalent = price == null ? null : price / term.months;
                          const isAnnual = term.id === "annual";

                          return (
                            <div key={term.id} className="rounded-lg border border-zinc-800 bg-zinc-950/80 p-3">
                              <div className="flex min-h-5 items-center justify-between gap-2">
                                <p className="text-xs font-medium text-zinc-300">{term.label}</p>
                                {isAnnual && <span className="text-[10px] font-semibold text-emerald-300">Best value</span>}
                              </div>
                              <p className="mt-1.5 text-base font-semibold text-white">
                                {price == null ? "Unavailable" : formatPrice(price, displayCurrency)}
                              </p>
                              <p className="mt-1 text-[11px] text-zinc-500">
                                {monthlyEquivalent == null ? " " : `${formatPrice(monthlyEquivalent, displayCurrency)}/mo equivalent`}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-5 flex-1 border-t border-zinc-800 pt-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-zinc-500">What's included</p>
                    <ul className="space-y-3">
                      {plan.modules.map((module) => {
                        const detail = moduleDetails[module.module];
                        return (
                          <li key={module.module} className="flex items-start gap-2.5">
                            <span aria-hidden="true" className="mt-px text-sm text-emerald-400">✓</span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-zinc-200">{detail?.label ?? humanizeModule(module.module)}</span>
                              {detail?.description && <span className="mt-0.5 block text-xs leading-5 text-zinc-500">{detail.description}</span>}
                            </span>
                          </li>
                        );
                      })}
                      {plan.modules.length === 1 && plan.modules[0].module === "CORE" && (
                        <li className="flex items-start gap-2.5 text-sm text-zinc-600">
                          <span aria-hidden="true">—</span>
                          <span>Resource bidding & allocation not included</span>
                        </li>
                      )}
                    </ul>
                  </div>

                  <Link
                    href="/login"
                    className={`mt-6 flex min-h-10 w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition ${isTotal ? "hmdl-btn hmdl-btn-primary" : "border border-zinc-700 text-white hover:border-zinc-500 hover:bg-zinc-800"}`}
                  >
                    {isFree ? "Get started for free" : `Get started with ${plan.name}`}
                  </Link>
                </article>
              );
            })}
          </section>
        )}

        <p className="mt-8 text-center text-xs text-zinc-600">Secure checkout is handled after Discord login.</p>
      </div>
    </main>
  );
}

function humanizeModule(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatPrice(value: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(value / 100);
}
