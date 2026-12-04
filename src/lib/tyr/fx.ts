export const TYR_CURRENCIES = ["PHP", "IDR", "MYR", "USD"] as const;
export type TyrCurrency = typeof TYR_CURRENCIES[number];
export type TyrUsdRates = Record<TyrCurrency, number>;

export type TyrFxSnapshot = {
  rates: TyrUsdRates;
  rateTime: string;
};

export async function getTyrUsdRates(): Promise<TyrFxSnapshot | null> {
  const token = process.env.WISE_API_TOKEN;
  if (!token) return null;

  const currencies = ["PHP", "IDR", "MYR"] as const;
  const results = await Promise.all(currencies.map(async (source) => {
    const url = new URL("https://api.wise.com/2026Q4/rates");
    url.searchParams.set("source", source);
    url.searchParams.set("target", "USD");
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      next: { revalidate: 300 },
    });
    if (!response.ok) throw new Error(`Wise exchange-rate request failed (${response.status}).`);
    const rows = await response.json() as { rate?: number; time?: string }[];
    const latest = Array.isArray(rows) ? rows[rows.length - 1] : undefined;
    if (!latest || typeof latest.rate !== "number" || !Number.isFinite(latest.rate) || latest.rate <= 0) {
      throw new Error(`Wise did not return a valid PHP/IDR/MYR to USD rate for ${source}.`);
    }
    return { currency: source, rate: latest.rate, time: latest.time ?? new Date().toISOString() };
  }));

  return {
    rates: { PHP: results[0].rate, IDR: results[1].rate, MYR: results[2].rate, USD: 1 },
    rateTime: results.reduce((latest, item) => item.time > latest ? item.time : latest, results[0].time),
  };
}

export function toTyrUsd(amount: number, currency: TyrCurrency, rates: TyrUsdRates) {
  return amount * rates[currency];
}
