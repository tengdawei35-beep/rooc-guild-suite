"use client";

import { useCallback, useEffect, useState } from "react";

type PartyMember = { memberId: string; characterName: string | null; job: string | null; joinedAt: string };
type Candidate = { id: string; characterName: string | null; job: string | null };
type ManagementParty = { id: string; createdByMemberId: string; creatorName: string | null; members: PartyMember[] };
type PartyData = {
  managementView?: boolean;
  parties?: ManagementParty[];
  ownMemberId: string;
  party: { id: string; createdByMemberId: string; isCreator: boolean; members: PartyMember[] } | null;
  candidates: Candidate[];
};

export default function PreferredPartyClient() {
  const [data, setData] = useState<PartyData | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/guild/preferred-party", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Failed to load Preferred Party.");
      setData(result);
      setSelectedMemberId(result.candidates?.[0]?.id ?? "");
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Preferred Party.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function mutate(action: "create" | "add" | "remove", memberId?: string) {
    try {
      setSaving(true); setError(null); setNotice(null);
      const response = await fetch("/api/guild/preferred-party", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(memberId ? { memberId } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Preferred Party update failed.");
      setNotice(action === "create" ? "Preferred Party created." : action === "add" ? "Member added." : "Member removed.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Preferred Party update failed.");
    } finally {
      setSaving(false);
    }
  }

  async function leaveParty() {
    if (!window.confirm("Leave your Preferred Party? If you are its creator, ownership will transfer to the longest-standing remaining member.")) return;
    try {
      setSaving(true); setError(null); setNotice(null);
      const response = await fetch("/api/guild/preferred-party", { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not leave Preferred Party.");
      setNotice("You left the Preferred Party.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not leave Preferred Party.");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !data) {
    return (
      <main className="hmdl-management min-h-screen text-white">
        <div className="hmdl-page">
          <p className="text-sm text-zinc-400">Loading Preferred Party…</p>
        </div>
      </main>
    );
  }

  if (data?.managementView) {
    return (
      <main className="hmdl-management min-h-screen text-white">
        <div className="hmdl-page">
          <section className="space-y-5">
            <header>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">Guild coordination</p>
              <h1 className="mt-1 text-2xl font-semibold text-white">Preferred Parties</h1>
              <p className="mt-2 max-w-2xl text-sm text-zinc-400">Overview of all member-created Preferred Parties in your guild. This management view is read-only.</p>
            </header>
            {error && <div role="alert" className="rounded-lg border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">{error}</div>}
            {(data.parties ?? []).length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
                <h2 className="text-base font-medium text-white">No Preferred Parties yet</h2>
                <p className="mt-1 text-sm text-zinc-400">Preferred Parties created by guild members will appear here.</p>
              </div>
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {(data.parties ?? []).map((party) => (
                  <article key={party.id} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-white">{party.creatorName || "Unnamed creator"}’s party</h2>
                        <p className="mt-1 text-xs text-zinc-500">{party.members.length} member{party.members.length === 1 ? "" : "s"}</p>
                      </div>
                      <span className="rounded-full border border-zinc-700 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">Read only</span>
                    </div>
                    <ul className="mt-3 divide-y divide-zinc-800">
                      {party.members.map((member) => (
                        <li key={member.memberId} className="flex items-center justify-between gap-3 py-2.5">
                          <span className="truncate text-sm text-zinc-100">{member.characterName || "Unnamed character"}{member.memberId === party.createdByMemberId ? <span className="ml-2 text-[10px] uppercase tracking-wide text-cyan-400">Creator</span> : null}</span>
                          <span className="shrink-0 text-xs text-zinc-500">{member.job || "Job not set"}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="hmdl-management min-h-screen text-white">
      <div className="hmdl-page">
        <section className="space-y-5">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">Guild coordination</p>
        <h1 className="mt-1 text-2xl font-semibold text-white">Preferred Party</h1>
        <p className="mt-2 max-w-2xl text-sm text-zinc-400">Group with guildmates you prefer to play alongside. Automated roster generation will prioritize keeping your party together, subject to event attendance, roles and party capacity.</p>
      </header>

      {error && <div role="alert" className="rounded-lg border border-red-900 bg-red-950/40 px-4 py-3 text-sm text-red-300">{error}</div>}
      {notice && <div role="status" className="rounded-lg border border-emerald-900 bg-emerald-950/30 px-4 py-3 text-sm text-emerald-300">{notice}</div>}

      {!data?.party ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <h2 className="text-lg font-medium text-white">You are not in a Preferred Party</h2>
          <p className="mt-1 text-sm text-zinc-400">Create a party to start grouping with guildmates. You can add members after creating it.</p>
          <button type="button" disabled={saving} onClick={() => void mutate("create")} className="mt-4 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50">Create Preferred Party</button>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">Your Preferred Party</h2>
              <p className="mt-1 text-xs text-zinc-500">{data.party.members.length} member{data.party.members.length === 1 ? "" : "s"} · {data.party.isCreator ? "You manage this party" : "You can leave at any time"}</p>
            </div>
            <button type="button" disabled={saving} onClick={() => void leaveParty()} className="rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-300 hover:border-red-800 hover:text-red-300 disabled:opacity-50">Leave party</button>
          </div>

          <ul className="mt-4 divide-y divide-zinc-800">
            {data.party.members.map((member) => (
              <li key={member.memberId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-100">{member.characterName || "Unnamed character"}{member.memberId === data.party?.createdByMemberId ? <span className="ml-2 text-[10px] uppercase tracking-wide text-cyan-400">Creator</span> : null}</p>
                  <p className="mt-0.5 text-xs text-zinc-500">{member.job || "Job not set"}</p>
                </div>
                {data.party?.isCreator && member.memberId !== data.ownMemberId && <button type="button" disabled={saving} onClick={() => void mutate("remove", member.memberId)} className="text-xs text-zinc-500 hover:text-red-300 disabled:opacity-50">Remove</button>}
              </li>
            ))}
          </ul>

          {data.party.isCreator && (
            <div className="mt-4 border-t border-zinc-800 pt-4">
              <label htmlFor="preferred-party-member" className="block text-xs font-medium text-zinc-400">Add a guild member</label>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <select id="preferred-party-member" value={selectedMemberId} onChange={(event) => setSelectedMemberId(event.target.value)} disabled={saving || data.candidates.length === 0} className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white">
                  {data.candidates.length === 0 ? <option value="">No available members</option> : data.candidates.map((member) => <option key={member.id} value={member.id}>{member.characterName || "Unnamed character"}{member.job ? ` · ${member.job}` : ""}</option>)}
                </select>
                <button type="button" disabled={saving || !selectedMemberId} onClick={() => void mutate("add", selectedMemberId)} className="rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-zinc-950 hover:bg-cyan-400 disabled:opacity-50">Add member</button>
              </div>
              <p className="mt-2 text-xs text-zinc-500">A member already in another Preferred Party cannot be added.</p>
            </div>
          )}
        </div>
      )}
        </section>
      </div>
    </main>
  );
}