import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getTyrAccess } from "@/lib/tyr/access";
import { calculateTyrMarket } from "@/lib/tyr/odds";
import { getTyrUsdRates, toTyrUsd, type TyrCurrency } from "@/lib/tyr/fx";
import TyrMyBets from "./TyrMyBets";

export const dynamic = "force-dynamic";
const rounds = ["Round of 32", "Round of 16", "Quarter-finals", "Semi-finals", "Final"];
const BETTING_CHANNEL_URL = "https://discord.com/channels/1488375000217026724/1488375001215406184";

export default async function TyrCupPage() {
  const [teams, matches, wagers, isAdmin] = await Promise.all([
    prisma.tyrCupTeam.findMany({ orderBy: [{ bracket: "asc" }, { seed: "asc" }] }),
    prisma.tyrCupMatch.findMany({ include: { teamA: true, teamB: true, winnerTeam: true }, orderBy: [{ bracket: "asc" }, { round: "asc" }, { matchNumber: "asc" }] }),
    prisma.tyrCupWager.findMany({ where: { status: "ACTIVE" }, select: { matchId: true, selectionTeamId: true, amount: true, currency: true } }),
    getTyrAccess(),
  ]);
  const fx = await getTyrUsdRates().catch(() => null);
  const totalMatches = matches.length;
  const settled = matches.filter((m) => m.status === "SETTLED").length;
  const totalWagerCount = wagers.length;
  const now = new Date();
  const fmt = (value: number, currency: string) => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  return <main className="min-h-screen bg-[#090d16] text-white">
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-5 border-b border-white/10 pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-xs font-bold uppercase tracking-[0.28em] text-amber-400">HMDL · Special Event</p><h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">TYR CUP <span className="text-amber-400">EXCHANGE</span></h1><p className="mt-2 text-sm text-slate-400">Two 32-team single-elimination brackets · Dynamic pool odds · 9% house rake</p></div>
        {isAdmin && <Link href="/tyr/admin" className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-amber-500/20">Manage tournament →</Link>}
      </header>
      <section className="mt-6 grid grid-cols-3 gap-3">
        <Stat label="Matches" value={String(totalMatches || 62)} />
        <Stat label="Settled" value={String(settled)} />
        <Stat label="Active wagers" value={String(totalWagerCount)} />
      </section>
      <TyrMyBets />
      {teams.length === 0 ? <div className="mt-10 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] p-10 text-center"><h2 className="text-xl font-bold">Brackets are being prepared</h2><p className="mt-2 text-sm text-slate-400">Tournament teams and matchups will appear here once entered by the administrator.</p></div> :
        <div className="mt-8 grid gap-8 xl:grid-cols-2">{(["A","B"] as const).map((bracket) => <section key={bracket}>
          <div className="mb-4 flex items-center justify-between"><h2 className="text-2xl font-bold">Bracket {bracket}</h2><span className="text-xs uppercase tracking-widest text-slate-500">{teams.filter((t) => t.bracket === bracket).length}/32 teams</span></div>
          {(() => { const bracketMatches = matches.filter((m) => m.bracket === bracket); const renderRounds = (subset: typeof matches) => <div className="space-y-5">{[1,2,3,4,5].map((round) => {
            const items = subset.filter((m) => m.round === round);
            if (!items.length) return null;
            return <div key={round}><h3 className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">{rounds[round-1]}</h3><div className="grid gap-2 sm:grid-cols-2">{items.map((match) => {
              const matchWagers = wagers.filter(w => w.matchId === match.id);
              const teamAPoolUsd = fx ? matchWagers.filter(w => w.selectionTeamId === match.teamAId).reduce((sum,w) => sum + toTyrUsd(Number(w.amount), w.currency as TyrCurrency, fx.rates), 0) : 0;
              const teamBPoolUsd = fx ? matchWagers.filter(w => w.selectionTeamId === match.teamBId).reduce((sum,w) => sum + toTyrUsd(Number(w.amount), w.currency as TyrCurrency, fx.rates), 0) : 0;
              const live = fx ? calculateTyrMarket(teamAPoolUsd, teamBPoolUsd) : { teamAOdds: null, teamBOdds: null };
              const lockedOdds = match.finalOdds as { teamA?: number | null; teamB?: number | null } | null;
              const teamAOdds = match.status === "OPEN" ? live.teamAOdds : lockedOdds?.teamA ?? null;
              const teamBOdds = match.status === "OPEN" ? live.teamBOdds : lockedOdds?.teamB ?? null;
              const bettingOpen = match.status === "OPEN" && (!match.bettingClosesAt || match.bettingClosesAt > now);
              const winnerOdds = match.winnerTeamId === match.teamAId ? teamAOdds : match.winnerTeamId === match.teamBId ? teamBOdds : null;
              return <article key={match.id} className="rounded-xl border border-white/10 bg-[#111827] p-3">
                <div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Match {match.matchNumber}</span><Status status={match.status} /></div>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
                  <div className="min-w-0">
                    <TeamLine name={match.teamA?.name ?? "TBD"} winner={false} />
                    <div className="my-1 border-t border-white/5" />
                    <TeamLine name={match.teamB?.name ?? "TBD"} winner={false} />
                  </div>
                  <div className="flex min-w-[88px] items-center justify-center">
                    {bettingOpen ? <a href={BETTING_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center whitespace-nowrap rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-300 transition hover:border-amber-300/60 hover:bg-amber-400/20">Place Bet ↗</a> :
                      match.status === "SETTLED" && match.winnerTeam ? <div className="text-center"><span className="block text-[9px] font-bold uppercase tracking-widest text-emerald-400">Winner</span><span className="mt-1 block max-w-[112px] truncate text-xs font-bold text-emerald-300">{match.winnerTeam.name}</span><span className="mt-1 block font-mono text-[11px] font-semibold text-amber-300">{winnerOdds?.toFixed(2) ?? "—"}x</span><span className="block text-[8px] uppercase tracking-wider text-slate-500">Final odds</span></div> : null}
                  </div>
                </div>
                {(match.startsAt || match.endsAt || match.bettingClosesAt || match.payoutAt) && <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/5 pt-2 text-[10px] text-slate-500">{match.startsAt && <ScheduleTime label="Start" value={match.startsAt} />}{match.endsAt && <ScheduleTime label="End" value={match.endsAt} />}{match.bettingClosesAt && <ScheduleTime label="Close" value={match.bettingClosesAt} />}{match.payoutAt && <ScheduleTime label="Payout" value={match.payoutAt} />}</div>}
                {match.status === "OPEN" && match.bettingClosesAt && match.bettingClosesAt <= now && <p className="mt-2 text-xs text-amber-300">Bet collection deadline passed · awaiting market lock</p>}
                <div className="mt-3 border-t border-white/5 pt-2"><div className="flex items-center justify-between text-xs"><span className="text-slate-400">Total betting pool</span><strong className="font-mono text-slate-100">{fx ? fmt(teamAPoolUsd + teamBPoolUsd, "USD") : "FX unavailable"}</strong></div><div className="mt-1 flex items-center justify-between text-xs"><span className="text-slate-400">{match.status === "SETTLED" ? "Final odds" : `Shared odds · ${match.status === "OPEN" ? "live" : "locked"}`}</span><span className="font-mono font-semibold text-amber-300">{teamAOdds?.toFixed(2) ?? "—"}x / {teamBOdds?.toFixed(2) ?? "—"}x</span></div>{fx && <p className="mt-1 text-[10px] text-slate-600">USD equivalent · Wise mid-market · {new Date(fx.rateTime).toLocaleString()}</p>}</div>
                {match.status === "CLOSED" && <p className="mt-2 text-xs text-amber-300">Betting closed · closing odds locked</p>}
              </article>;
            })}</div></div>;
          })}</div>; const openMatches = bracketMatches.filter((m) => m.status === "OPEN"); const closedMatches = bracketMatches.filter((m) => m.status !== "OPEN"); return <div className="space-y-5"><section><div className="mb-2 flex items-center justify-between"><h3 className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">Open matches</h3><span className="text-[10px] text-slate-500">{openMatches.length} matches</span></div>{openMatches.length ? renderRounds(openMatches) : <p className="rounded-xl border border-white/10 bg-white/[0.02] px-3 py-4 text-center text-xs text-slate-500">No open matches in this bracket.</p>}</section><details className="group rounded-xl border border-white/10 bg-white/[0.02] p-3"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-300"><span>Closed matches</span><span className="flex items-center gap-2 text-xs font-normal text-slate-500">{closedMatches.length} matches <span className="transition group-open:rotate-180">⌄</span></span></summary><div className="mt-4">{closedMatches.length ? renderRounds(closedMatches) : <p className="py-3 text-center text-xs text-slate-500">No closed matches yet.</p>}</div></details></div>; })()}
        </section>)}</div>}
      <footer className="mt-10 border-t border-white/10 pt-5 text-xs leading-5 text-slate-500">Displayed odds are indicative until betting closes. All accepted wagers across currencies in the same match receive the same closing odds. Pool totals and odds use Wise mid-market rates converted to USD. House rake: 9% of the opposing pool. Any transaction fee is deducted from winning amounts before payout. No payments or deposits are processed by this module.</footer>
    </div>
  </main>;
}
function Stat({label,value}:{label:string;value:string}) { return <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4"><p className="text-[10px] uppercase tracking-widest text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></div>; }
function Status({status}:{status:string}) { return <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${status==="OPEN"?"bg-emerald-400/10 text-emerald-300":status==="CLOSED"?"bg-amber-400/10 text-amber-300":"bg-slate-700 text-slate-300"}`}>{status}</span>; }
function TeamLine({name,winner}:{name:string;winner:boolean}) { return <div className="flex items-center justify-between gap-2 py-1"><span className={`truncate text-sm ${winner?"font-bold text-emerald-300":"text-slate-200"}`}>{name}</span>{winner&&<span className="text-[10px] font-bold text-emerald-400">WINNER</span>}</div>; }

function ScheduleTime({label,value}:{label:string;value:Date}) {
  const date = value;
  const dateText = date.toLocaleDateString("en", { day: "numeric", month: "short" });
  const timeText = date.toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hour12: false });
  return <span className="inline-flex items-center gap-1 whitespace-nowrap" title={date.toLocaleString()}>
    <span className="text-slate-600">{label}</span>
    <span className="font-medium tabular-nums text-slate-300">{dateText} · {timeText}</span>
  </span>;
}
