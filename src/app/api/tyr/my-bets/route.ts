import { NextResponse } from "next/server";
import { getCurrentPlatformUser } from "@/lib/auth/platform";
import { prisma } from "@/lib/prisma";
import { calculateTyrMarket, floorCurrencyAmount } from "@/lib/tyr/odds";
import { getTyrUsdRates, toTyrUsd, type TyrCurrency } from "@/lib/tyr/fx";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentPlatformUser();
  if (!user) return NextResponse.json({ error: "Sign in with Discord to view your bets." }, { status: 401 });

  const [wallets, walletTransactions] = await Promise.all([
    prisma.tyrCupWallet.findMany({ where: { discordId: user.discordId }, orderBy: { currency: "asc" } }),
    prisma.tyrCupWalletTransaction.findMany({ where: { wallet: { discordId: user.discordId } }, include: { wallet: true }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  const wagers = await prisma.tyrCupWager.findMany({
    where: { discordId: user.discordId },
    include: { selectionTeam: true, match: { include: { teamA: true, teamB: true, winnerTeam: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const openMatchIds = [...new Set(wagers.filter(w => w.match.status === "OPEN" && w.status === "ACTIVE").map(w => w.matchId))];
  const marketWagers = openMatchIds.length
    ? await prisma.tyrCupWager.findMany({ where: { matchId: { in: openMatchIds }, status: "ACTIVE" }, select: { matchId: true, selectionTeamId: true, amount: true, currency: true } })
    : [];

  const fx = await getTyrUsdRates().catch(() => null);

  const bets = wagers.map(wager => {
    const amount = Number(wager.amount);
    const isSettled = wager.status === "SETTLED";
    const isVoided = wager.status === "VOIDED";
    let currentOdds: number | null = wager.closingOdds ? Number(wager.closingOdds) : null;

    if (wager.match.status === "OPEN" && wager.status === "ACTIVE") {
      if (fx) {
        const market = marketWagers.filter(w => w.matchId === wager.matchId);
        const teamA = market.filter(w => w.selectionTeamId === wager.match.teamAId).reduce((sum, w) => sum + toTyrUsd(Number(w.amount), w.currency as TyrCurrency, fx.rates), 0);
        const teamB = market.filter(w => w.selectionTeamId === wager.match.teamBId).reduce((sum, w) => sum + toTyrUsd(Number(w.amount), w.currency as TyrCurrency, fx.rates), 0);
        const live = calculateTyrMarket(teamA, teamB);
        currentOdds = wager.selectionTeamId === wager.match.teamAId ? live.teamAOdds : live.teamBOdds;
      } else currentOdds = null;
    }

    const grossPayout = isSettled
      ? Number(wager.payout ?? 0) + Number(wager.transactionFee)
      : !isVoided && currentOdds !== null
        ? floorCurrencyAmount(amount * currentOdds)
        : null;
    return {
      id: wager.id,
      createdAt: wager.createdAt.toISOString(),
      currency: wager.currency,
      amount: wager.amount.toString(),
      status: wager.status,
      selectionTeam: wager.selectionTeam.name,
      match: {
        bracket: wager.match.bracket,
        round: wager.match.round,
        matchNumber: wager.match.matchNumber,
        status: wager.match.status,
        teamA: wager.match.teamA?.name ?? "TBD",
        teamB: wager.match.teamB?.name ?? "TBD",
        winner: wager.match.winnerTeam?.name ?? null,
        payoutAt: wager.match.payoutAt?.toISOString() ?? null,
      },
      odds: currentOdds,
      grossPayout,
      transactionFee: wager.transactionFee.toString(),
      netPayout: isSettled ? wager.payout?.toString() ?? "0" : null,
      outcome: isSettled ? (wager.match.winnerTeamId === wager.selectionTeamId ? "WON" : "LOST") : isVoided ? "VOIDED" : "PENDING",
    };
  });

  const summary = Object.fromEntries(["PHP", "IDR", "MYR", "USD"].map(currency => {
    const rows = bets.filter(b => b.currency === currency);
    const settled = rows.filter(b => b.status === "SETTLED");
    const active = rows.filter(b => b.status === "ACTIVE");
    const totalStaked = rows.filter(b => b.status !== "VOIDED").reduce((sum, b) => sum + Number(b.amount), 0);
    const confirmedReturns = settled.reduce((sum, b) => sum + Number(b.netPayout ?? 0), 0);
    const potentialReturns = active.reduce((sum, b) => sum + (b.grossPayout ?? 0), 0);
    return [currency, { totalStaked, confirmedReturns, potentialReturns, netResult: confirmedReturns - settled.reduce((sum, b) => sum + Number(b.amount), 0) }];
  }).filter(([, value]) => (value as { totalStaked: number }).totalStaked > 0));

  return NextResponse.json({
    discordId: user.discordId,
    bets,
    summary,
    balances: wallets.map(wallet => ({ currency: wallet.currency, balance: wallet.balance.toString() })),
    transactions: walletTransactions.map(tx => ({ id: tx.id, currency: tx.wallet.currency, type: tx.type, amount: tx.amount.toString(), balanceAfter: tx.balanceAfter.toString(), reason: tx.reason, createdAt: tx.createdAt.toISOString() })),
  }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
}
