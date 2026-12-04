import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { getTyrAccess } from "@/lib/tyr/access";
import { calculateTyrMarket } from "@/lib/tyr/odds";

export const dynamic = "force-dynamic";
const currencies = ["PHP", "IDR", "MYR", "USD"] as const;
type Currency = typeof currencies[number];
const brackets = ["A", "B"] as const;

function asNumber(value: Prisma.Decimal | number | string) { return Number(value); }
function bad(message: string, status = 400) { return NextResponse.json({ error: message }, { status }); }

export async function GET() {
  const access = await getTyrAccess();
  const admin = access?.role === "ADMIN";
  const [teams, matches, wagers, adminWagers] = await Promise.all([
    prisma.tyrCupTeam.findMany({ orderBy: [{ bracket: "asc" }, { seed: "asc" }] }),
    prisma.tyrCupMatch.findMany({ include: { teamA: true, teamB: true, winnerTeam: true }, orderBy: [{ bracket: "asc" }, { round: "asc" }, { matchNumber: "asc" }] }),
    prisma.tyrCupWager.findMany({ where: { status: "ACTIVE" }, select: { matchId: true, selectionTeamId: true, amount: true, currency: true } }),
    access ? prisma.tyrCupWager.findMany({ include: { match: true, selectionTeam: true }, orderBy: { createdAt: "desc" }, take: 500 }) : Promise.resolve([]),
  ]);
  const marketByMatch: Record<string, Record<string, { teamAPool: number; teamBPool: number; teamAOdds: number | null; teamBOdds: number | null; totalPool: number }>> = {};
  for (const match of matches) {
    marketByMatch[match.id] = {};
    for (const currency of currencies) {
      const matchWagers = wagers.filter((w) => w.matchId === match.id && w.currency === currency);
      const a = matchWagers.filter((w) => w.selectionTeamId === match.teamAId).reduce((sum, w) => sum + asNumber(w.amount), 0);
      const b = matchWagers.filter((w) => w.selectionTeamId === match.teamBId).reduce((sum, w) => sum + asNumber(w.amount), 0);
      const live = calculateTyrMarket(a, b);
      const locked = match.finalOdds as Record<string, { teamA: number | null; teamB: number | null }> | null;
      marketByMatch[match.id][currency] = match.status === "OPEN" ? live : { ...live, teamAOdds: locked?.[currency]?.teamA ?? null, teamBOdds: locked?.[currency]?.teamB ?? null };
    }
  }
  return NextResponse.json({
    rake: 0.09,
    teams,
    matches: matches.map((match) => ({ ...match, closedAt: match.closedAt?.toISOString() ?? null, settledAt: match.settledAt?.toISOString() ?? null })),
    markets: marketByMatch,
    adminWagers: adminWagers.map((w) => ({ ...w, amount: w.amount.toString(), closingOdds: w.closingOdds?.toString() ?? null, payout: w.payout?.toString() ?? null, transactionFee: w.transactionFee.toString(), createdAt: w.createdAt.toISOString() })),
    subAdmins: admin ? await prisma.tyrCupSubAdmin.findMany({ orderBy: { createdAt: "desc" } }) : [],
    accessRole: access?.role ?? null,
  });
}

export async function POST(request: Request) {
  const access = await getTyrAccess();
  if (!access) return bad("Tyr Cup operator access required.", 403);
  const admin = access.role === "ADMIN";
  const operatorDiscordId = access.user.discordId;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return bad("Invalid request body."); }

  if (body.action === "setupBracket") {
    if (!admin) return bad("Only the primary administrator can edit brackets.", 403);
    const bracket = String(body.bracket);
    const names = Array.isArray(body.teams) ? body.teams.map((v) => String(v).trim()).filter(Boolean) : [];
    if (!brackets.includes(bracket as typeof brackets[number]) || names.length !== 32 || new Set(names.map((n) => n.toLowerCase())).size !== 32) {
      return bad("Enter exactly 32 unique team names for Bracket A or B.");
    }
    const existingWagers = await prisma.tyrCupWager.count({ where: { match: { bracket: bracket as "A" | "B" } } });
    if (existingWagers) return bad("This bracket already has wager records and cannot be reset.");
    const seedOrder = [1,32,16,17,8,25,9,24,4,29,13,20,5,28,12,21,2,31,15,18,7,26,10,23,3,30,14,19,6,27,11,22];
    await prisma.$transaction(async (tx) => {
      await tx.tyrCupMatch.deleteMany({ where: { bracket: bracket as "A" | "B" } });
      await tx.tyrCupTeam.deleteMany({ where: { bracket: bracket as "A" | "B" } });
      const created = await Promise.all(names.map((name, index) => tx.tyrCupTeam.create({ data: { bracket: bracket as "A" | "B", name, seed: index + 1 } })));
      const bySeed = new Map(created.map((team) => [team.seed, team]));
      for (let round = 1; round <= 5; round++) {
        const count = 16 / Math.pow(2, round - 1);
        for (let matchNumber = 1; matchNumber <= count; matchNumber++) {
          const teamA = round === 1 ? bySeed.get(seedOrder[(matchNumber - 1) * 2]!) : null;
          const teamB = round === 1 ? bySeed.get(seedOrder[(matchNumber - 1) * 2 + 1]!) : null;
          await tx.tyrCupMatch.create({ data: { bracket: bracket as "A" | "B", round, matchNumber, teamAId: teamA?.id, teamBId: teamB?.id } });
        }
      }
    });
    return NextResponse.json({ success: true });
  }

  if (body.action === "manageSubAdmin") {
    if (!admin) return bad("Only the primary administrator can manage sub-admins.", 403);
    const discordId = String(body.discordId ?? "").trim();
    if (!/^\d{5,25}$/.test(discordId)) return bad("Enter a valid numeric Discord ID.");
    if (body.enabled === false) {
      await prisma.tyrCupSubAdmin.updateMany({ where: { discordId }, data: { active: false } });
    } else {
      await prisma.tyrCupSubAdmin.upsert({ where: { discordId }, create: { discordId, addedByDiscordId: operatorDiscordId, active: true }, update: { active: true } });
    }
    return NextResponse.json({ success: true });
  }

  if (body.action === "updateRoundSchedule") {
    if (!admin) return bad("Only the primary administrator can change match schedules.", 403);
    const bracket = String(body.bracket ?? "");
    const round = Number(body.round);
    if (!brackets.includes(bracket as typeof brackets[number]) || !Number.isInteger(round) || round < 1 || round > 5) return bad("Select a valid bracket and round.");
    const parseDate = (value: unknown) => value ? new Date(String(value)) : null;
    const startsAt = parseDate(body.startsAt), endsAt = parseDate(body.endsAt), bettingClosesAt = parseDate(body.bettingClosesAt), payoutAt = parseDate(body.payoutAt);
    if ([startsAt, endsAt, bettingClosesAt, payoutAt].some(d => d && !Number.isFinite(d.getTime()))) return bad("One or more schedule dates are invalid.");
    if (startsAt && endsAt && endsAt < startsAt) return bad("Match end must be after match start.");
    if (startsAt && bettingClosesAt && bettingClosesAt > startsAt) return bad("Betting must close no later than match start.");
    if (payoutAt && endsAt && payoutAt < endsAt) return bad("Payout time must be after match end.");
    const result = await prisma.tyrCupMatch.updateMany({ where: { bracket: bracket as "A" | "B", round, status: "OPEN" }, data: { startsAt, endsAt, bettingClosesAt, payoutAt } });
    if (result.count === 0) return bad("There are no open matches left to schedule in this round.", 409);
    return NextResponse.json({ success: true, updatedCount: result.count });
  }

  if (body.action === "updateSchedule") {
    if (!admin) return bad("Only the primary administrator can change match schedules.", 403);
    const matchId = String(body.matchId ?? "");
    const match = await prisma.tyrCupMatch.findUnique({ where: { id: matchId } });
    if (!match || match.status !== "OPEN") return bad("Only open matches can be rescheduled.", 409);
    const parseDate = (value: unknown) => value ? new Date(String(value)) : null;
    const startsAt = parseDate(body.startsAt), endsAt = parseDate(body.endsAt), bettingClosesAt = parseDate(body.bettingClosesAt), payoutAt = parseDate(body.payoutAt);
    if ([startsAt, endsAt, bettingClosesAt, payoutAt].some(d => d && !Number.isFinite(d.getTime()))) return bad("One or more schedule dates are invalid.");
    if (startsAt && endsAt && endsAt < startsAt) return bad("Match end must be after match start.");
    if (startsAt && bettingClosesAt && bettingClosesAt > startsAt) return bad("Betting must close no later than match start.");
    if (payoutAt && endsAt && payoutAt < endsAt) return bad("Payout time must be after match end.");
    await prisma.tyrCupMatch.update({ where: { id: matchId }, data: { startsAt, endsAt, bettingClosesAt, payoutAt } });
    return NextResponse.json({ success: true });
  }

  if (body.action === "addWager") {
    const matchId = String(body.matchId ?? "");
    const selectionTeamId = String(body.selectionTeamId ?? "");
    const discordId = String(body.discordId ?? "").trim();
    const currency = String(body.currency ?? "");
    const amount = Number(body.amount);
    if (!matchId || !selectionTeamId || !/^\d{5,25}$/.test(discordId) || !currencies.includes(currency as Currency) || !Number.isFinite(amount) || amount <= 0) return bad("Enter a valid Discord ID, match, selection, currency and positive amount.");
    const match = await prisma.tyrCupMatch.findUnique({ where: { id: matchId } });
    if (!match || match.status !== "OPEN") return bad("This match is not accepting wagers.", 409);
    if (match.bettingClosesAt && new Date() >= match.bettingClosesAt) return bad("The scheduled betting collection deadline has passed.", 409);
    if (![match.teamAId, match.teamBId].includes(selectionTeamId)) return bad("The selected team is not part of this match.");
    await prisma.tyrCupWager.create({ data: { matchId, selectionTeamId, discordId, currency: currency as Currency, amount: new Prisma.Decimal(amount.toFixed(4)), enteredByDiscordId: operatorDiscordId } });
    return NextResponse.json({ success: true }, { status: 201 });
  }

  if (body.action === "voidWager") {
    if (!admin) return bad("Only the primary administrator can void wagers.", 403);
    const wagerId = String(body.wagerId ?? "");
    const wager = await prisma.tyrCupWager.findUnique({ where: { id: wagerId }, include: { match: true } });
    if (!wager || wager.status !== "ACTIVE" || wager.match.status !== "OPEN") return bad("Only active wagers on open matches can be voided.", 409);
    await prisma.tyrCupWager.update({ where: { id: wagerId }, data: { status: "VOIDED", voidedAt: new Date() } });
    return NextResponse.json({ success: true });
  }

  if (body.action === "closeMatch") {
    if (!admin) return bad("Only the primary administrator can close markets.", 403);
    const matchId = String(body.matchId ?? "");
    const match = await prisma.tyrCupMatch.findUnique({ where: { id: matchId } });
    if (!match || match.status !== "OPEN" || !match.teamAId || !match.teamBId) return bad("Match must have two teams and be open before closing.", 409);
    const active = await prisma.tyrCupWager.findMany({ where: { matchId, status: "ACTIVE" } });
    const odds: Record<string, { teamA: number | null; teamB: number | null }> = {};
    const closing: { id: string; closingOdds: Prisma.Decimal }[] = [];
    const zero = new Prisma.Decimal(0);
    const rake = new Prisma.Decimal("0.09");
    for (const currency of currencies) {
      const selected = active.filter((w) => w.currency === currency);
      const a = selected.filter((w) => w.selectionTeamId === match.teamAId).reduce((sum, w) => sum.add(w.amount), zero);
      const b = selected.filter((w) => w.selectionTeamId === match.teamBId).reduce((sum, w) => sum.add(w.amount), zero);
      const decimalOdds = (own: Prisma.Decimal, opposing: Prisma.Decimal) => own.gt(0)
        ? new Prisma.Decimal(1).plus(new Prisma.Decimal(1).minus(rake).mul(opposing).div(own).toDecimalPlaces(6, Prisma.Decimal.ROUND_DOWN))
        : null;
      const aOdds = decimalOdds(a, b);
      const bOdds = decimalOdds(b, a);
      odds[currency] = { teamA: aOdds?.toNumber() ?? null, teamB: bOdds?.toNumber() ?? null };
      for (const wager of selected) {
        const value = wager.selectionTeamId === match.teamAId ? aOdds : bOdds;
        if (!value) return bad("Unable to calculate closing odds for an empty selection pool.", 409);
        closing.push({ id: wager.id, closingOdds: value });
      }
    }
    await prisma.$transaction(async (tx) => {
      for (const item of closing) await tx.tyrCupWager.update({ where: { id: item.id }, data: { closingOdds: item.closingOdds } });
      await tx.tyrCupMatch.update({ where: { id: matchId }, data: { status: "CLOSED", finalOdds: odds, closedAt: new Date() } });
    });
    return NextResponse.json({ success: true, odds });
  }

  if (body.action === "settleMatch") {
    if (!admin) return bad("Only the primary administrator can settle matches.", 403);
    const matchId = String(body.matchId ?? "");
    const winnerTeamId = String(body.winnerTeamId ?? "");
    const match = await prisma.tyrCupMatch.findUnique({ where: { id: matchId } });
    if (!match || match.status !== "CLOSED" || ![match.teamAId, match.teamBId].includes(winnerTeamId)) return bad("Close the match and select one of its teams as winner.", 409);
    const active = await prisma.tyrCupWager.findMany({ where: { matchId, status: "ACTIVE" } });
    const zero = new Prisma.Decimal(0);
    if (match.payoutAt && new Date() < match.payoutAt) return bad("Payouts are scheduled for a later time.", 409);
    const feeMap = body.transactionFees && typeof body.transactionFees === "object" ? body.transactionFees as Record<string, unknown> : {};
    let payouts: { id: string; gross: Prisma.Decimal; transactionFee: Prisma.Decimal; payout: Prisma.Decimal }[];
    try { payouts = active.map((wager) => {
      const gross = wager.selectionTeamId === winnerTeamId ? wager.amount.mul(wager.closingOdds ?? zero).toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN) : zero;
      const feeNumber = Number(feeMap[wager.currency] ?? 0);
      if (!Number.isFinite(feeNumber) || feeNumber < 0) throw new Error("Invalid transaction fee.");
      const fee = new Prisma.Decimal(feeNumber.toFixed(4));
      const transactionFee = gross.gt(0) ? fee : zero;
      return { id: wager.id, gross, transactionFee, payout: gross.minus(transactionFee) };
    }); } catch { return bad("Enter valid non-negative transaction fees for each currency."); }
    if (payouts.some(p => p.transactionFee.isNegative())) return bad("Transaction fees cannot be negative.");
    if (payouts.some(p => p.payout.isNegative())) return bad("Transaction fee cannot exceed a winning wager amount.");
    // Verify exact Decimal totals against the available pool after the 9% losing-pool rake.
    for (const currency of currencies) {
      const pool = active.filter((w) => w.currency === currency);
      const winners = pool.filter((w) => w.selectionTeamId === winnerTeamId);
      const losers = pool.filter((w) => w.selectionTeamId !== winnerTeamId);
      const totalPool = pool.reduce((sum, w) => sum.add(w.amount), zero);
      const losingPool = losers.reduce((sum, w) => sum.add(w.amount), zero);
      const available = totalPool.minus(losingPool.mul("0.09"));
      const winningIds = new Set(winners.map((w) => w.id));
      const due = payouts.filter((p) => winningIds.has(p.id)).reduce((sum, p) => sum.add(p.payout), zero);
      if (due.gt(available)) return bad("Settlement blocked: payout would exceed the available pool.", 409);
    }
    await prisma.$transaction(async (tx) => {
      for (const payout of payouts) await tx.tyrCupWager.update({ where: { id: payout.id }, data: { status: "SETTLED", payout: payout.payout, transactionFee: payout.transactionFee, settledAt: new Date() } });
      await tx.tyrCupMatch.update({ where: { id: matchId }, data: { winnerTeamId, status: "SETTLED", settledAt: new Date() } });
      if (match.round < 5) {
        const nextMatchNumber = Math.ceil(match.matchNumber / 2);
        const side = match.matchNumber % 2 === 1 ? "teamAId" : "teamBId";
        await tx.tyrCupMatch.update({ where: { bracket_round_matchNumber: { bracket: match.bracket, round: match.round + 1, matchNumber: nextMatchNumber } }, data: { [side]: winnerTeamId } });
      }
    });
    return NextResponse.json({ success: true, settledWagers: payouts.length });
  }

  if (!admin) return bad("Only the primary administrator can perform this action.", 403);
  return bad("Unknown action.");
}
