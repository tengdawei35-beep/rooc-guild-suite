"use client";

import { useCallback, useEffect, useState } from "react";

type Resource = { id: string; name: string; type: "FEATHER" | "CARD" | "ASTROCORE"; optedIn: boolean };
type Payload = { member: { id: string; characterName: string | null }; resources: Resource[] };

const TYPE_LABELS: Record<Resource["type"], string> = { FEATHER: "Feathers", CARD: "Cards", ASTROCORE: "Astrocores" };

export default function RoocRotationPreferencesClient() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/guild/resources/rotation-preferences", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to load preferences.");
      setPayload(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load preferences.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  async function setPreference(resourceId: string, optedIn: boolean) {
    if (!payload) return;
    const resource = payload.resources.find((item) => item.id === resourceId);
    if (!resource || resource.optedIn === optedIn) return;
    setSaving(resourceId);
    setError("");
    setPayload((current) => current ? { ...current, resources: current.resources.map((item) => item.id === resourceId ? { ...item, optedIn } : item) } : current);
    try {
      const response = await fetch("/api/guild/resources/rotation-preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resourceId, optedIn }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to update preference.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update preference.");
      await load();
    } finally {
      setSaving(null);
    }
  }

  async function setAll(optedIn: boolean) {
    if (!payload) return;
    for (const resource of payload.resources) {
      if (resource.optedIn !== optedIn) await setPreference(resource.id, optedIn);
    }
  }

  const resources = payload?.resources ?? [];
  const groups = (["FEATHER", "CARD", "ASTROCORE"] as const).map((type) => ({ type, items: resources.filter((item) => item.type === type) })).filter((group) => group.items.length > 0);

  return (
    <section className="mt-6 space-y-6">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-semibold text-white">{payload?.member.characterName || "Your character"}</h2>
            <p className="mt-1 text-sm text-zinc-400">Choose which resources you want included in your normal bidding rotation.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={loading || saving !== null || resources.length === 0} onClick={() => void setAll(true)} className="rounded-lg border border-emerald-800 px-3 py-2 text-sm text-emerald-300 hover:bg-emerald-950/40 disabled:opacity-40">Opt into all</button>
            <button type="button" disabled={loading || saving !== null || resources.length === 0} onClick={() => void setAll(false)} className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-800 disabled:opacity-40">Opt out of all</button>
          </div>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-red-900 bg-red-950/30 p-4 text-sm text-red-300">{error}</div>}
      {loading ? <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-500">Loading your preferences…</div> :
        resources.length === 0 ? <div className="rounded-xl border border-dashed border-zinc-700 p-8 text-center text-sm text-zinc-500">There are no active resources available for bidding rotation.</div> :
        groups.map((group) => (
          <section key={group.type} className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900">
            <div className="border-b border-zinc-800 px-5 py-4">
              <h3 className="font-semibold text-zinc-100">{TYPE_LABELS[group.type]}</h3>
            </div>
            <div className="divide-y divide-zinc-800">
              {group.items.map((resource) => (
                <div key={resource.id} className="flex items-center justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-sm font-medium text-zinc-200">{resource.name}</p>
                    <p className="mt-1 text-xs text-zinc-500">{resource.optedIn ? "Included in your rotation" : "Excluded from your normal rotation"}</p>
                  </div>
                  <button type="button" disabled={saving !== null} aria-pressed={resource.optedIn} onClick={() => void setPreference(resource.id, !resource.optedIn)} className={`min-w-28 rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-50 ${resource.optedIn ? "border-emerald-800 bg-emerald-950/30 text-emerald-300 hover:bg-emerald-950/60" : "border-zinc-700 bg-zinc-950 text-zinc-300 hover:bg-zinc-800"}`}>
                    {saving === resource.id ? "Saving…" : resource.optedIn ? "Opted in" : "Opted out"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        ))
      }
      <p className="text-xs leading-5 text-zinc-500">Opting out only affects normal bidding rotation for that resource. Existing reservations and recovery allocations are handled separately. You can change your preferences at any time; changes apply to future allocation runs.</p>
    </section>
  );
}
