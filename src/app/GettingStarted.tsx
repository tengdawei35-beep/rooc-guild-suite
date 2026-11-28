"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Task = {
  id: string;
  title: string;
  description: string;
  href: string;
  complete: boolean;
  count?: number;
};
type State = {
  tasks: Task[];
  completed: number;
  total: number;
  dismissed: boolean;
  readOnly?: boolean;
};

export default function GettingStarted() {
  const [state, setState] = useState<State | null>(null);
  const [expanded, setExpanded] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    try {
      const response = await fetch("/api/guild/onboarding", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The setup guide could not be loaded.");
      const next = result as State;
      setState(next);
      if (next.completed === next.total) setExpanded(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The setup guide could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function setDismissed(dismissed: boolean) {
    if (!state || state.readOnly || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/guild/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dismissed }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to update the setup guide.");
      setState(current => current ? { ...current, dismissed } : current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update the setup guide.");
    } finally {
      setBusy(false);
    }
  }

  if (loading && !state) {
    return <div className="mx-auto mb-6 w-full max-w-[96rem] rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-sm text-zinc-400" role="status">Loading guild setup…</div>;
  }
  if (!state || state.total === 0) {
    return error ? <div className="mx-auto mb-6 flex w-full max-w-[96rem] flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 text-sm text-rose-300" role="alert"><span>{error}</span><button type="button" disabled={loading} onClick={() => { setLoading(true); void load(); }} className="text-xs font-medium underline underline-offset-4 disabled:opacity-50">Retry</button></div> : null;
  }

  const percent = Math.round((state.completed / state.total) * 100);
  if (state.dismissed) {
    return <div className="mx-auto mb-6 flex w-full max-w-[96rem] flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3">
      <div>
        <p className="text-sm font-medium text-zinc-200">Guild setup guide hidden</p>
        <p className="text-xs text-zinc-500">{state.completed} of {state.total} setup steps complete.</p>
      </div>
      <button type="button" disabled={busy || state.readOnly} onClick={() => void setDismissed(false)} className="text-sm font-medium text-indigo-300 hover:text-indigo-200 disabled:cursor-not-allowed disabled:opacity-50">Reopen guide</button>
      {error && <p role="alert" className="w-full text-xs text-rose-300">{error}</p>}
    </div>;
  }

  return <section className="mx-auto mb-6 w-full max-w-[96rem] rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5" aria-labelledby="getting-started-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300/80">GUILD SETUP</p>
        <h2 id="getting-started-title" className="mt-1 text-base font-semibold text-zinc-100">Getting started with Heimdall</h2>
        <p className="mt-1 text-xs text-zinc-400">{state.completed === state.total ? "Your core setup is complete. You can revisit these steps any time." : "A short checklist to get your guild operations running."}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="text-xs tabular-nums text-zinc-400">{state.completed}/{state.total} · {percent}%</span>
        <button type="button" aria-expanded={expanded} aria-controls="getting-started-steps" onClick={() => setExpanded(value => !value)} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white">{expanded ? "Collapse" : "View steps"}</button>
        <button type="button" disabled={busy || state.readOnly} onClick={() => void setDismissed(true)} className="text-xs text-zinc-500 underline decoration-zinc-700 underline-offset-4 hover:text-zinc-200 disabled:cursor-not-allowed disabled:opacity-50">Hide</button>
      </div>
    </div>

    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-label="Guild setup progress" aria-valuemin={0} aria-valuemax={state.total} aria-valuenow={state.completed}>
      <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: percent + "%" }} />
    </div>

    {expanded && <div id="getting-started-steps" className="mt-4 grid gap-2 md:grid-cols-2">
      {state.tasks.map((task, index) => <article key={task.id} className="flex min-w-0 items-start gap-3 rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-3">
        <span aria-hidden="true" className={task.complete ? "mt-0.5 text-emerald-400" : "mt-0.5 text-zinc-600"}>{task.complete ? "✓" : String(index + 1).padStart(2, "0")}</span>
        <div className="min-w-0 flex-1">
          <h3 className={task.complete ? "text-sm font-medium text-zinc-500" : "text-sm font-medium text-zinc-200"}>{task.title}</h3>
          <p className="mt-1 text-xs leading-5 text-zinc-500">{task.description}</p>
          <Link href={task.href} className="mt-2 inline-flex text-xs font-medium text-indigo-300 hover:text-indigo-200">{task.complete ? "Review" : "Set up"} <span aria-hidden="true" className="ml-1">→</span></Link>
        </div>
        <span className={task.complete ? "shrink-0 text-[11px] text-emerald-400" : "shrink-0 text-[11px] text-zinc-600"}>{task.complete ? "Complete" : "To do"}</span>
      </article>)}
    </div>}

    {state.completed === state.total && <p className="mt-3 text-xs text-emerald-300" role="status">All available setup steps are complete.</p>}
    {state.readOnly && <p className="mt-3 text-xs text-amber-300">This guild is read-only until its subscription is renewed. You can review setup, but cannot change this guide.</p>}
    {error && <p role="alert" className="mt-3 text-xs text-rose-300">{error}</p>}
  </section>;
}
