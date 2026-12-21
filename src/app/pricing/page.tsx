import Link from "next/link";
import { HMDL_MARK } from "@/lib/hmdl-brand";
import Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripePriceId, type BillingTerm } from "@/lib/billing/stripe-prices";

const DISCORD_URL = "https://discord.gg/NrT2RKnh8M";

const moduleLabels: Record<string, string> = {
  CORE: "Core guild management",
  RESOURCE_SUITE: "Resources, bidding & allocation",
};

const TERMS = [
  { id: "monthly", label: "1 month", months: 1, days: 30 },
  { id: "quarterly", label: "3 months", months: 3, days: 90 },
  { id: "semiannual", label: "6 months", months: 6, days: 180 },
  { id: "annual", label: "1 year", months: 12, days: 365 },
] as const;

function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  return secretKey ? new Stripe(secretKey) : null;
}

async function getDisplayPrices(planName: string, fallbackCents: number) {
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
        const price = await stripe.prices.retrieve(priceId);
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
  const monthly = entries.find(([id]) => id === "monthly")?.[1]?.amount ?? (fallbackCents > 0 ? fallbackCents : null);
  return {
    currency,
    prices: Object.fromEntries(entries.map(([id, value]) => {
      const term = TERMS.find((item) => item.id === id)!;
      return [id, value?.amount ?? (monthly != null ? Math.round(monthly * term.months) : null)];
    })),
  };
}

export default async function PricingPage() {
  const plans = await prisma.plan.findMany({
    where: { active: true },
    include: { modules: true },
    orderBy: [{ priceCents: "asc" }, { name: "asc" }],
  });

  const planPrices = await Promise.all(
    plans.map(async (plan) => ({
      plan,
      pricing: await getDisplayPrices(plan.name, plan.priceCents),
    })),
  );

  return (
    <main className="hmdl-pricing-workspace min-h-screen bg-zinc-950 px-6 py-10 text-white sm:px-10">
      <div className="hmdl-page mx-auto max-w-6xl">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 text-2xl font-bold tracking-tight"><img src={HMDL_MARK} alt="" className="h-12 w-12 rounded-lg object-contain" /><span>HMDL</span></Link>
          <div className="flex items-center gap-5 text-sm">
            <Link href="/login" className="text-zinc-400 hover:text-white">Login</Link>
            <a href={DISCORD_URL} target="_blank" rel="noreferrer" className="text-zinc-400 hover:text-white">Discord ↗</a>
          </div>
        </header>

        <section className="mx-auto mt-16 max-w-3xl text-center">
          <img src={HMDL_MARK} alt="HMDL — Heimdall Guild Management Suite" className="mx-auto mb-6 h-32 w-32 object-contain" /><p className="text-sm font-medium uppercase tracking-[0.3em] text-amber-300/70">HEIMDALL · GUILD MANAGEMENT SUITE</p>
          <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">Choose the tools your guild needs.</h1>
          <p className="mt-5 text-zinc-400">Start with core guild management or unlock the full resource, bidding and allocation suite.</p>
        </section>

        {planPrices.length === 0 ? (
          <section className="mx-auto mt-12 max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center text-zinc-400">
            Plans are being prepared. Join the HMDL Discord for updates.
          </section>
        ) : (
          <section className="mx-auto mt-12 grid max-w-7xl gap-5 md:grid-cols-3">
            {planPrices.map(({ plan, pricing }) => {
              const prices = pricing.prices;
              const displayCurrency = pricing.currency ?? plan.currency;
              const total = plan.name.toLowerCase().includes("total");
              const monthlyPrice = prices.monthly;

              return (
                <article key={plan.id} className={`rounded-2xl border p-7 ${total ? "border-zinc-500 bg-zinc-900" : "border-zinc-800 bg-zinc-950"}`}>
                  <div className="flex items-start justify-between gap-5">
                    <div>
                      <h2 className="text-2xl font-semibold">{plan.name}</h2>
                      {total && <span className="mt-2 inline-flex rounded-full hmdl-btn hmdl-btn-primary px-2.5 py-1 text-xs font-semibold">Everything included</span>}
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold">{monthlyPrice == null ? "Pricing unavailable" : formatPrice(monthlyPrice, displayCurrency)}</p>
                      <p className="text-xs uppercase tracking-wide text-zinc-500">per month</p>
                    </div>
                  </div>

                  <p className="mt-5 min-h-12 text-sm leading-6 text-zinc-400">{plan.description ?? "Guild management tools for your community."}</p>

                  <div className="mt-6 border-t border-zinc-800 pt-5">
                    <p className="text-sm font-semibold text-zinc-200">Choose your billing term</p>
                    <p className="mt-1 text-xs text-zinc-500">Choose the billing period that works for your guild.</p>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {TERMS.map((term) => {
                        const price = prices[term.id];
                        const daily = price == null ? null : price / term.days;
                        const monthlyEquivalent = price == null ? null : price / term.months;

                        return (
                          <div key={term.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="font-semibold text-white">{term.label}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-lg font-bold">{price == null ? "Unavailable" : formatPrice(price, displayCurrency)}</p>
                              </div>
                            </div>
                            <div className="mt-3 flex items-center justify-between border-t border-zinc-800 pt-3 text-xs text-zinc-500">
                              <span>{monthlyEquivalent == null ? "—" : `${formatPrice(monthlyEquivalent, displayCurrency)}/month equivalent`}</span>
                              <span>{daily == null ? "—" : `${formatPrice(daily, displayCurrency)}/day`}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-6 space-y-3 border-t border-zinc-800 pt-5">
                    {plan.modules.map((module) => (
                      <p key={module.module} className="text-sm text-zinc-200">✓ {moduleLabels[module.module] ?? module.module}</p>
                    ))}
                    {plan.modules.length === 1 && plan.modules[0].module === "CORE" && (
                      <p className="text-sm text-zinc-600">— Resources, bidding & allocation not included</p>
                    )}
                  </div>

                  <Link href="/login" className={`mt-8 flex w-full items-center justify-center px-5 py-3 text-sm font-semibold ${total ? "hmdl-btn hmdl-btn-primary" : "rounded-lg border border-zinc-700 text-white hover:bg-zinc-800"}`}>
                    Get started with {plan.name}
                  </Link>
                </article>
            );
            })}
          </section>
        )}

        <p className="mt-10 text-center text-xs text-zinc-600">Secure checkout is handled after Discord login.</p>
      </div>
    </main>
  );
}

function formatPrice(value: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(value / 100);
}
