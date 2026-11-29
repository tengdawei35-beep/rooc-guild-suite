"use client";

import { useState } from "react";

type Creator = {
  id: string;
  discordUserId: string;
  discordUsername: string;
  maxGuilds: number;
  freeMonths: number;
  complimentaryPlanId: string | null;
  active: boolean;
  guildCount: number;
};

type PlanOption = { id: string; name: string };
type GuildAccess = {
  id: string;
  name: string;
  discordGuildId: string;
  planName: string | null;
  status: string | null;
  provider: string | null;
  expiresAt: string | null;
  cancelAtPeriodEnd: boolean;
};

const inputClass = "min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-sky-500/20";

export default function GuildCreatorsClient({
  initialCreators,
  plans,
  initialGuilds,
}: {
  initialCreators: Creator[];
  plans: PlanOption[];
  initialGuilds: GuildAccess[];
}) {
  const [creators, setCreators] = useState(initialCreators);
  const [guilds, setGuilds] = useState(initialGuilds);
  const [discordUserId, setDiscordUserId] = useState("");
  const [discordUsername, setDiscordUsername] = useState("");
  const [maxGuilds, setMaxGuilds] = useState("1");
  const [freeMonths, setFreeMonths] = useState("1");
  const [newCreatorPlan, setNewCreatorPlan] = useState(plans.find((plan) => plan.name.toLowerCase().includes("total"))?.id ?? plans[0]?.id ?? "");
  const [selectedPlan, setSelectedPlan] = useState(plans.find((plan) => plan.name.toLowerCase().includes("total"))?.id ?? plans[0]?.id ?? "");
  const [duration, setDuration] = useState("permanent");
  const [grantingGuildId, setGrantingGuildId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingCreatorId, setUpdatingCreatorId] = useState("");

  async function addCreator(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/guild-creators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordUserId, discordUsername, maxGuilds: Number(maxGuilds), freeMonths: Number(freeMonths), complimentaryPlanId: newCreatorPlan }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Failed to add creator.");
      setCreators((current) => [...current, { ...payload.creator, guildCount: 0 }].sort((a, b) => a.discordUsername.localeCompare(b.discordUsername)));
      setDiscordUserId(""); setDiscordUsername(""); setMaxGuilds("1"); setFreeMonths("1");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add creator.");
    } finally { setSaving(false); }
  }

  async function updateCreator(creator: Creator, changes: Partial<Creator>) {
    setError("");
    setUpdatingCreatorId(creator.id);
    try {
      const response = await fetch("/api/admin/guild-creators", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: creator.id, ...changes }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Failed to update creator.");
      setCreators((current) => current.map((item) => item.id === creator.id ? { ...payload.creator, guildCount: item.guildCount } : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update creator.");
    } finally {
      setUpdatingCreatorId("");
    }
  }

  async function grantAccess(guild: GuildAccess) {
    if (!selectedPlan) { setError("No active plans are available."); return; }
    setError("");
    setGrantingGuildId(guild.id);
    try {
      const response = await fetch("/api/admin/guild-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guildId: guild.id, planId: selectedPlan, durationMonths: duration === "permanent" ? "permanent" : Number(duration) }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Failed to grant guild access.");
      setGuilds((current) => current.map((item) => item.id === guild.id ? {
        ...item,
        planName: payload.subscription.planName,
        status: "ACTIVE",
        provider: "complimentary",
        expiresAt: payload.subscription.expiresAt,
        cancelAtPeriodEnd: false,
      } : item));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to grant guild access.");
    } finally { setGrantingGuildId(""); }
  }

  async function removeCreator(id: string) {
    if (!window.confirm("Remove this guild creator? They will no longer be allowed to create new guilds.")) return;
    const response = await fetch(`/api/admin/guild-creators?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const payload = await response.json();
    if (!response.ok) { setError(payload.error ?? "Failed to remove creator."); return; }
    setCreators((current) => current.filter((item) => item.id !== id));
  }

  function accessLabel(guild: GuildAccess) {
    if (!guild.planName) return "No subscription";
    if (guild.provider === "complimentary" && guild.expiresAt === null) return `${guild.planName} • Permanent complimentary`;
    if (guild.provider === "complimentary" && guild.expiresAt) return `${guild.planName} • Complimentary until ${new Date(guild.expiresAt).toLocaleDateString()}`;
    return `${guild.planName} • ${guild.status ?? "Unknown"}`;
  }

  return (
    <div className="hmdl-creator-admin-client space-y-8">
      <form onSubmit={addCreator} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Add Guild Creator</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_130px_minmax(160px,1fr)_auto]">
          <label className="text-xs text-zinc-400">Discord User ID<input value={discordUserId} onChange={(event) => setDiscordUserId(event.target.value)} placeholder="Discord User ID" className={`mt-1 w-full ${inputClass}`} required /></label>
          <label className="text-xs text-zinc-400">Discord username<input value={discordUsername} onChange={(event) => setDiscordUsername(event.target.value)} placeholder="Discord username" className={`mt-1 w-full ${inputClass}`} required /></label>
          <label className="text-xs text-zinc-400">Max guilds<input value={maxGuilds} onChange={(event) => setMaxGuilds(event.target.value)} type="number" min="1" className={`mt-1 w-full ${inputClass}`} required /></label>
          <label className="text-xs text-zinc-400">Free months<input value={freeMonths} onChange={(event) => setFreeMonths(event.target.value)} type="number" min="1" className={`mt-1 w-full ${inputClass}`} required /></label>
          <label className="text-xs text-zinc-400">Complimentary plan<select value={newCreatorPlan} onChange={(event) => setNewCreatorPlan(event.target.value)} className={`mt-1 w-full ${inputClass}`} required><option value="">Select plan</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
          <button disabled={saving || !newCreatorPlan} className="hmdl-btn hmdl-btn-primary min-h-10 self-end rounded-lg px-5 py-2 text-sm font-medium disabled:opacity-50">{saving ? "Adding…" : "Add"}</button>
        </div>
        <p className="mt-3 text-xs text-zinc-500">The selected plan and free duration are automatically applied whenever this creator provisions a guild.</p>
        {error && <p role="alert" aria-live="polite" className="mt-4 text-sm text-red-400">{error}</p>}
      </form>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <div>
          <h2 className="text-lg font-semibold">Guild Access</h2>
          <p className="mt-1 text-sm text-zinc-500">Grant or extend complimentary access for existing guilds. Permanent access has no expiry.</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:max-w-2xl">
          <label className="text-sm text-zinc-400">Plan<select value={selectedPlan} onChange={(event) => setSelectedPlan(event.target.value)} className={`mt-1 w-full ${inputClass}`}>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
          <label className="text-sm text-zinc-400">Complimentary duration<select value={duration} onChange={(event) => setDuration(event.target.value)} className={`mt-1 w-full ${inputClass}`}><option value="permanent">Permanent</option><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></select></label>
        </div>
        <div className="mt-4 divide-y divide-zinc-800 overflow-hidden rounded-lg border border-zinc-800">
          {guilds.length === 0 ? <p className="px-5 py-8 text-center text-sm text-zinc-500">No guilds configured.</p> : guilds.map((guild) => (
            <div key={guild.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-medium">{guild.name}</p><p className="mt-1 text-xs text-zinc-500">{guild.discordGuildId} • {accessLabel(guild)}</p></div>
              <button type="button" aria-label={`${guild.provider === "complimentary" ? "Grant or extend" : "Grant"} complimentary access for ${guild.name}`} disabled={grantingGuildId === guild.id || !selectedPlan} onClick={() => void grantAccess(guild)} className="hmdl-btn hmdl-btn-primary min-h-10 shrink-0 rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50">{grantingGuildId === guild.id ? "Applying…" : guild.provider === "complimentary" ? "Grant / Extend" : "Grant complimentary"}</button>
            </div>
          ))}
        </div>
        {error && <p role="alert" aria-live="polite" className="mt-4 text-sm text-red-400">{error}</p>}
      </section>

      <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
        <div className="border-b border-zinc-800 px-4 py-4 sm:px-5"><h2 className="font-semibold">Authorized Creators</h2></div>
        {creators.length === 0 ? <p className="px-6 py-10 text-center text-sm text-zinc-500">No guild creators configured.</p> : <div className="divide-y divide-zinc-800">
          {creators.map((creator) => <div key={creator.id} className="grid gap-3 px-4 py-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_90px_110px_minmax(150px,1fr)_minmax(160px,1fr)_auto_auto] md:items-center">
            <div><p className="font-medium">{creator.discordUsername}</p><p className="mt-1 text-xs text-zinc-500">{creator.discordUserId}</p></div>
            <div className="text-sm"><p className="text-zinc-400">Guilds</p><p className="mt-1 font-medium">{creator.guildCount} / {creator.maxGuilds}</p></div>
            <label className="text-sm text-zinc-400">Max guilds<input type="number" min="1" value={creator.maxGuilds} onChange={(event) => void updateCreator(creator, { maxGuilds: Number(event.target.value) })} className={`mt-1 w-full ${inputClass}`} /></label>
            <label className="text-sm text-zinc-400">Free months<input type="number" min="1" value={creator.freeMonths} onChange={(event) => void updateCreator(creator, { freeMonths: Number(event.target.value) })} className={`mt-1 w-full ${inputClass}`} /></label>
            <label className="text-sm text-zinc-400">Complimentary plan<select value={creator.complimentaryPlanId ?? ""} disabled={updatingCreatorId === creator.id} onChange={(event) => void updateCreator(creator, { complimentaryPlanId: event.target.value })} className={`mt-1 w-full ${inputClass}`}><option value="">Select plan</option>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select></label>
            <button type="button" aria-pressed={creator.active} aria-label={`${creator.active ? "Disable" : "Enable"} ${creator.discordUsername}`} onClick={() => void updateCreator(creator, { active: !creator.active })} className={`rounded-lg border px-3 py-2 text-sm ${creator.active ? "border-emerald-900 text-emerald-400" : "border-zinc-700 text-zinc-500"}`}>{creator.active ? "Active" : "Disabled"}</button>
            <button type="button" aria-label={`Remove ${creator.discordUsername}`} onClick={() => void removeCreator(creator.id)} className="text-sm text-red-400 hover:text-red-300">Remove</button>
          </div>)}
        </div>}
      </section>
    </div>
  );
}
