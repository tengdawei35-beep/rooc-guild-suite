"use client";

import { useCallback, useEffect, useState } from "react";

type Bet = {
  id: string;
  createdAt: string;
  currency: string;
  amount: string;
  status: "ACTIVE" | "VOIDED" | "SETTLED";
  selectionTeam: string;
  match: { bracket: string; round: number; matchNumber: number; status: string; teamA: string; teamB: string; winner: string | null; payoutAt: string | null };
  odds: number | null;
  grossPayout: number | null;
  transactionFee: string;
  netPayout: string | null;
  outcome: "WON" | "LOST" | "VOIDED" | "PENDING";
};
type Summary = Record<string, { totalStaked: number; confirmedReturns: number; potentialReturns: number; netResult: number }>;
type WalletBalance = { currency: string; balance: string };
type WalletTransaction = { id: string; currency: string; type: string; amount: string; balanceAfter: string; reason: string; createdAt: string };
type Payload = { bets: Bet[]; summary: Summary; balances: WalletBalance[]; transactions: WalletTransaction[] };
const roundNames = ["", "Round of 32", "Round of 16", "Quarter-finals", "Semi-finals", "Final"];
const money = (value: number, currency: string) => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);

export default function TyrMyBets() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/tyr/my-bets", { cache: "no-store" });
      const payload = await response.json();
      setNeedsSignIn(response.status === 401);
      if (!response.ok) throw new Error(payload.error ?? "Unable to load your bets.");
      setData(payload);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load your bets.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  return <section id="my-bets" className="mt-8 scroll-mt-6 rounded-2xl border border-amber-400/20 bg-[#111827] p-5 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Personal dashboard</p><h2 className="mt-1 text-2xl font-black">My Bets</h2><p className="mt-1 text-sm text-slate-400">Your wagers, locked odds and payout status across both brackets.</p></div>
      <button onClick={() => void load()} disabled={loading} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-200 disabled:opacity-50">{loading ? "Refreshing…" : "Refresh"}</button>
    </div>
    {error ? <div className="mt-5 rounded-xl border border-white/10 bg-[#0b1220] p-5 text-center"><p className="text-sm text-slate-300">{error}</p>{needsSignIn && <><a href="/api/auth/discord?returnTo=%2Ftyr" className="mt-3 inline-flex rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950">Sign in with Discord</a><p className="mt-2 text-xs text-slate-500">Use the same Discord account whose ID was provided when your wager was recorded.</p></>}</div>
    : loading && !data ? <p className="py-8 text-center text-sm text-slate-400">Loading your wagers…</p>
    : <>
      <div className="mt-5"><h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">Available wallet balance</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{["PHP","IDR","MYR","USD"].map(currency=>{const wallet=data.balances.find(w=>w.currency===currency);return <div key={currency} className="rounded-xl border border-emerald-400/15 bg-[#0b1220] p-4"><p className="text-xs font-bold uppercase tracking-widest text-slate-500">{currency} balance</p><p className="mt-1 text-xl font-bold text-emerald-300">{money(Number(wallet?.balance??0),currency)}</p></div>})}</div></div>
      {Object.keys(data.summary).length>0&&<><h3 className="mt-5 mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">Betting summary</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Object.entries(data.summary).map(([currency, s])=><div key={currency} className="rounded-xl border border-white/10 bg-[#0b1220] p-4"><p className="text-xs font-bold uppercase tracking-widest text-slate-500">{currency} · Total staked</p><p className="mt-1 text-xl font-bold">{money(s.totalStaked,currency)}</p><div className="mt-3 space-y-1 text-xs"><div className="flex justify-between gap-2"><span className="text-slate-500">Confirmed returns</span><span className="text-emerald-300">{money(s.confirmedReturns,currency)}</span></div><div className="flex justify-between gap-2"><span className="text-slate-500">Potential active returns</span><span className="text-amber-300">{money(s.potentialReturns,currency)}</span></div><div className="flex justify-between gap-2"><span className="text-slate-500">Settled net result</span><span className={s.netResult>=0?"text-emerald-300":"text-red-300"}>{money(s.netResult,currency)}</span></div></div></div>)}</div></>}
      {data.bets.length===0?<div className="mt-5 rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-slate-500">No wagers found. Your available wallet balances are shown above.</div>:<div className="mt-5 space-y-3">{data.bets.map(b=><article key={b.id} className="rounded-xl border border-white/10 bg-[#0b1220] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Bracket {b.match.bracket} · {roundNames[b.match.round]} · Match {b.match.matchNumber}</p><p className="mt-1 font-semibold text-slate-100">{b.match.teamA} <span className="text-slate-500">vs</span> {b.match.teamB}</p><p className="mt-1 text-xs text-slate-400">Your selection: <strong className="text-amber-300">{b.selectionTeam}</strong></p></div><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${b.outcome==="WON"?"bg-emerald-400/10 text-emerald-300":b.outcome==="LOST"||b.outcome==="VOIDED"?"bg-slate-700 text-slate-300":"bg-amber-400/10 text-amber-300"}`}>{b.outcome==="PENDING"?(b.match.status==="CLOSED"?"Awaiting result":"Active"):b.outcome}</span></div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/5 pt-3 sm:grid-cols-4"><div><p className="text-[10px] uppercase text-slate-500">Stake</p><p className="mt-1 text-sm font-semibold">{money(Number(b.amount),b.currency)}</p></div><div><p className="text-[10px] uppercase text-slate-500">{b.match.status==="OPEN"?"Current odds":"Locked odds"}</p><p className="mt-1 font-mono text-sm font-semibold text-amber-300">{b.odds===null?"—":b.odds.toFixed(4)+"x"}</p></div><div><p className="text-[10px] uppercase text-slate-500">{b.status==="SETTLED"?"Gross return":"Potential gross return"}</p><p className="mt-1 text-sm font-semibold">{b.grossPayout===null?"Pending":money(b.grossPayout,b.currency)}</p></div><div><p className="text-[10px] uppercase text-slate-500">{b.status==="SETTLED"?"Confirmed net payout":"Net payout"}</p><p className="mt-1 text-sm font-semibold text-emerald-300">{b.netPayout!==null?money(Number(b.netPayout),b.currency):b.status==="VOIDED"?"—":"Pending settlement"}</p></div></div>
      {b.status==="SETTLED"&&Number(b.transactionFee)>0&&<p className="mt-2 text-[11px] text-slate-500">Transaction fee deducted: {money(Number(b.transactionFee),b.currency)}</p>}
      {b.outcome==="PENDING"&&b.grossPayout!==null&&<p className="mt-2 text-[11px] text-slate-500">Potential return is an estimate. Final payout is confirmed after the match is settled and any transaction fee is deducted.</p>}
      {b.match.winner&&<p className="mt-2 text-xs text-slate-400">Match winner: <strong className="text-slate-200">{b.match.winner}</strong></p>}
      </article>)}</div>}
      <div className="mt-6"><h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">Wallet transaction history</h3>{data.transactions.length===0?<p className="rounded-xl border border-white/10 bg-[#0b1220] p-4 text-sm text-slate-500">No wallet transactions yet.</p>:<div className="space-y-2">{data.transactions.map(tx=><div key={tx.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0b1220] px-3 py-2.5 text-xs"><div><p className="font-semibold text-slate-200">{tx.type.replaceAll("_"," ")}</p><p className="mt-1 text-slate-500">{tx.reason} · {new Date(tx.createdAt).toLocaleString()}</p></div><div className="text-right"><p className={Number(tx.amount)>=0?"font-semibold text-emerald-300":"font-semibold text-amber-300"}>{Number(tx.amount)>=0?"+":""}{money(Number(tx.amount),tx.currency)}</p><p className="mt-1 text-slate-500">Balance {money(Number(tx.balanceAfter),tx.currency)}</p></div></div>)}</div>}</div>
    </>}
  </section>;
}
