"use client";

import { useMemo, useState } from "react";
import { jobsForGame } from "@/lib/constants/jobs";
import { RO3_STAT_INPUT_FIELDS } from "@/lib/constants/ro3-stats";

const ROOC_FIELDS = [
  ["pdef", "PDEF"], ["mdef", "MDEF"], ["patk", "PATK"], ["matk", "MATK"], ["hp", "HP"],
  ["pvpDamageBonus", "PVP Damage Bonus"], ["pvpDamageReduction", "PVP Damage Reduction"],
  ["pdmgPercent", "PDMG"], ["mdmgPercent", "MDMG"], ["pdmgReductionPercent", "PDMG.R"], ["mdmgReductionPercent", "MDMG.R"],
  ["critRes", "CRIT RES"], ["ignorePdef", "Ignore PDEF"], ["ignoreMdef", "Ignore MDEF"],
  ["damageVsSmall", "Damage vs Small"], ["damageReductionVsSmall", "Reduction vs Small"],
  ["damageVsMedium", "Damage vs Medium"], ["damageReductionVsMedium", "Reduction vs Medium"],
  ["damageVsBrute", "Damage vs Brute"], ["damageReductionVsBrute", "Reduction vs Brute"],
  ["damageVsDemiHuman", "Damage vs Demi-Human"], ["damageReductionVsDemiHuman", "Reduction vs Demi-Human"],
  ["equipmentPdefPercent", "Equipment PDEF %"], ["equipmentMdefPercent", "Equipment MDEF %"],
] as const;

const RO3_FIELDS = RO3_STAT_INPUT_FIELDS;

type Field = string;
type Stats = Record<Field, string>;
type Existing = { id: string; characterName: string; job: string | null; status?: "PENDING" | "ACCEPTED" | "DENIED"; ro3Stats?: Record<string, number|string|null>; ro3StatSources?: Record<string, "OCR" | "MANUAL">; [key: string]: unknown };

function emptyStats(existing?: Existing | null): Stats { return Object.fromEntries(ROOC_FIELDS.map(([key]) => [key, existing?.[key] == null ? "" : String(existing[key])])) as Stats; }

export default function ApplicantApplyClient({ token, guildId, guildName, gameType, discordUserId, discordUsername, existingApplication, isCasual }: { token: string; guildId: string; guildName: string; gameType: "ROOC" | "RO3"; discordUserId: string; discordUsername: string; existingApplication: Existing | null; isCasual: boolean }) {
  const FIELDS = gameType === "RO3" ? RO3_FIELDS : ROOC_FIELDS;
  const [characterName, setCharacterName] = useState(existingApplication?.characterName ?? "");
  const [job, setJob] = useState(existingApplication?.job ?? "");
  const [stats, setStats] = useState<Record<string,string>>(() => gameType === "RO3" ? Object.fromEntries(RO3_FIELDS.map(([key]) => [key, String(existingApplication?.ro3Stats?.[key] ?? "")])) : emptyStats(existingApplication));
  const [ro3StatSources, setRo3StatSources] = useState<Record<string, "OCR" | "MANUAL">>(() => Object.fromEntries(Object.entries(existingApplication?.ro3StatSources ?? {})));\n  const [files, setFiles] = useState<File[]>([]);
  const [rawText, setRawText] = useState("");
  const [ocrComplete, setOcrComplete] = useState(false);
  const [reading, setReading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const locked = existingApplication?.status === "ACCEPTED";
  const isDenied = existingApplication?.status === "DENIED";

  const rawPdef = useMemo(() => { if (gameType !== "ROOC") return 0; const absolute = Number(stats.pdef || 0); const percent = Number(stats.equipmentPdefPercent || 0) / 100; return percent <= -1 ? 0 : absolute / (1 + percent); }, [gameType, stats.pdef, stats.equipmentPdefPercent]);

  async function readScreenshots() {
    if (!files.length) return setError("Select at least one screenshot first.");
    setReading(true); setOcrComplete(false); setError(""); setMessage("");
    try {
      const formData = new FormData(); files.forEach((file) => formData.append("images", file));
      const response = await fetch(`/api/apply/${token}/ocr`, { method: "POST", body: formData }); const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "OCR failed.");
      const detected = Object.fromEntries(Object.entries(data.stats ?? {}).map(([key, value]) => [key, String(value)]));
      setStats((current) => ({ ...current, ...detected }));
      setRo3StatSources((current) => ({ ...current, ...Object.fromEntries(Object.keys(detected).map((key) => [key, "OCR" as const])) }));
      setRawText(data.rawText ?? ""); setOcrComplete(true); setMessage("OCR complete. Review every field before submitting.");
    } catch (err) { setError(err instanceof Error ? err.message : "OCR failed."); }
    finally { setReading(false); }
  }

  async function submit() {
    if (!characterName.trim() || !job.trim()) return setError("Character Name and Job are required.");
    if (!isCasual && gameType === "RO3") {
      const missing = RO3_FIELDS.filter(([key]) => !stats[key]?.trim());
      if (missing.length) return setError(`Complete all required RO3 fields before submitting: ${missing.map(([, label]) => label).join(", ")}.`);
    }
    if (!isCasual && !ocrComplete) return setError(`Read your ${gameType} screenshots before submitting.`);
    setSubmitting(true); setError(""); setMessage("");
    try { const response = await fetch(`/api/apply/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ applicationId: existingApplication?.id, characterName: characterName.trim(), job: job.trim(), ...stats, ...(gameType === "RO3" ? { ro3StatSources } : {}) }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Application failed."); setMessage("Application submitted successfully. Guild officers can now review your stats."); }
    catch (err) { setError(err instanceof Error ? err.message : "Application failed."); }
    finally { setSubmitting(false); }
  }

  const status = existingApplication?.status;
  return <main className="hmdl-applicant-form-workspace min-h-screen bg-zinc-950 p-6 text-white"><div className="hmdl-page mx-auto max-w-6xl py-8"><header className="mb-8"><p className="text-sm font-medium uppercase tracking-widest text-zinc-500">{guildName}</p><h1 className="mt-2 text-3xl font-bold">Apply to {guildName}</h1><p className="mt-2 text-zinc-400">Your Discord identity is verified. {isCasual ? "Submit your character name and job. Stats and screenshots are optional." : `Upload your ${gameType} screenshots and review the OCR results before submitting.`}</p></header>
    {status && <div className={`mb-6 rounded-xl border p-4 ${status === "ACCEPTED" ? "border-emerald-800 bg-emerald-950/40 text-emerald-300" : status === "DENIED" ? "border-red-800 bg-red-950/40 text-red-300" : "border-amber-800 bg-amber-950/40 text-amber-300"}`}><p className="text-xs font-semibold uppercase tracking-wide">Application Status</p><p className="mt-1 text-lg font-semibold">{status === "PENDING" ? "Pending Review" : status === "ACCEPTED" ? "Accepted" : "Denied — you may re-apply"}</p>{isDenied && <p className="mt-1 text-sm text-red-300/80">Update your information and submit again for guild review.</p>}</div>}
    {gameType === "ROOC" && <section className="mb-6 grid gap-4 md:grid-cols-3"><Info label="Discord User ID" value={discordUserId} /><Info label="Discord Username" value={discordUsername} /><Info label="RAW PDEF" value={rawPdef.toFixed(2)} /></section>}
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><div className="grid gap-4 md:grid-cols-2"><label className="text-sm text-zinc-400">Character Name<input disabled={locked || reading} value={characterName} onChange={(e) => setCharacterName(e.target.value)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50" /></label><label className="text-sm text-zinc-400">Job<select disabled={locked || reading} value={job} onChange={(e) => setJob(e.target.value)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"><option value="">Select job…</option>{jobsForGame(gameType).map((option) => <option key={option} value={option}>{option}</option>)}</select></label></div>
      <div className="mt-8 border-t border-zinc-800 pt-6"><h2 className="font-semibold">{gameType} screenshots {isCasual && <span className="text-xs font-normal text-zinc-500">(optional)</span>}</h2><p className="mt-1 text-sm text-zinc-500">Up to 12 images, 8 MB each.</p><label className="mt-4 inline-flex cursor-pointer items-center rounded-lg border border-zinc-600 bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-700 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"><span>Choose screenshots</span><input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={locked || reading} onChange={(e) => setFiles(Array.from(e.target.files ?? []))} /></label>{files.length > 0 && <span className="ml-3 text-sm text-zinc-400">{files.length} file{files.length === 1 ? "" : "s"} selected</span>}<button onClick={readScreenshots} disabled={locked || reading} className="ml-3 rounded-lg hmdl-btn hmdl-btn-primary px-4 py-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50">{reading ? "Reading screenshots…" : "Read screenshots"}</button></div>
      <div className="mt-8 border-t border-zinc-800 pt-6"><div className="flex items-center justify-between"><h2 className="font-semibold">Review stats {isCasual && <span className="text-xs font-normal text-zinc-500">(optional)</span>}</h2><span className="text-xs text-zinc-500">{ocrComplete ? "Edit any OCR result before submitting." : isCasual ? "Enter stats manually or use screenshot OCR, if available." : "Stats are locked until screenshots are read."}</span></div><p className="mt-2 text-xs text-amber-400">Any field entered or edited manually will be flagged for officer validation.</p><div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{FIELDS.map(([key, label]) => {
        return <label key={key} className="text-xs text-zinc-500">{label}{gameType === "RO3" && stats[key]?.trim() && <span className={`ml-2 text-[10px] font-semibold ${ro3StatSources[key] === "MANUAL" ? "text-amber-400" : "text-emerald-400"}`}>{ro3StatSources[key] === "MANUAL" ? "MANUAL" : "OCR"}</span>}<input required={!isCasual} disabled={locked || (!isCasual && !ocrComplete) || reading} value={stats[key]} onChange={(e) => { setStats((current) => ({ ...current, [key]: e.target.value })); if (gameType === "RO3") setRo3StatSources((current) => ({ ...current, [key]: "MANUAL" })); }} inputMode="decimal" className="mt-1 w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50" /></label>;
      })}</div></div>
      {rawText && <details className="mt-6 border-t border-zinc-800 pt-6"><summary className="cursor-pointer text-sm text-zinc-400">Show raw OCR output</summary><pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-950 p-4 text-xs text-zinc-500">{rawText}</pre></details>}{error && <p className="mt-6 rounded-lg border border-red-900 bg-red-950/40 p-3 text-sm text-red-300">{error}</p>}{message && <p className="mt-6 rounded-lg border border-emerald-900 bg-emerald-950/40 p-3 text-sm text-emerald-300">{message}</p>}<div className="mt-8 flex justify-end border-t border-zinc-800 pt-6"><button onClick={submit} disabled={locked || submitting || reading || (!isCasual && !ocrComplete)} className="rounded-lg hmdl-btn hmdl-btn-primary px-5 py-3 font-medium disabled:cursor-not-allowed disabled:opacity-50">{submitting ? "Submitting…" : isDenied ? "Re-apply" : "Submit application"}</button></div></section></div></main>;
}

function Info({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4"><p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p><p className="mt-1 truncate text-sm text-zinc-200">{value}</p></div>; }
