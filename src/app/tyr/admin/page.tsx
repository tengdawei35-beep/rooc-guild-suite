import { redirect } from "next/navigation";
import Link from "next/link";
import { getPlatformAdmin } from "@/lib/platform-admin";
import TyrAdminClient from "./TyrAdminClient";

export const dynamic = "force-dynamic";
export default async function TyrAdminPage() {
  if (!(await getPlatformAdmin())) redirect("/login");
  return <main className="min-h-screen bg-[#090d16] text-white"><div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
    <div className="mb-7 flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-amber-400">Tyr Cup · Administration</p><h1 className="mt-1 text-3xl font-black">Tournament Control</h1><p className="mt-1 text-sm text-slate-400">Bracket setup, manual wager entry, market closure and settlement.</p></div><Link href="/tyr" className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">← Public board</Link></div>
    <TyrAdminClient />
  </div></main>;
}
