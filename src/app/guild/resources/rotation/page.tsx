import { requirePageAuth } from "@/lib/auth";
import { hasGuildModule, isRoocGuild, RESOURCE_SUITE_MODULE } from "@/lib/auth/modules";
import ManagementPageHeader from "@/app/ManagementPageHeader";
import RoocRotationPreferencesClient from "./RoocRotationPreferencesClient";

export default async function RoocRotationPreferencesPage() {
  const auth = await requirePageAuth();
  if (!(await isRoocGuild(auth.guild.id))) {
    return <main className="hmdl-management min-h-screen bg-zinc-950 text-white"><div className="hmdl-page mx-auto max-w-5xl px-6 py-10"><ManagementPageHeader eyebrow="RESOURCES" title="Bidding Rotation" description="Manage which resources you want to participate in." /><div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">Bidding rotation preferences are only available to ROOC guilds.</div></div></main>;
  }
  if (!(await hasGuildModule(auth.guild.id, RESOURCE_SUITE_MODULE))) {
    return <main className="hmdl-management min-h-screen bg-zinc-950 text-white"><div className="hmdl-page mx-auto max-w-5xl px-6 py-10"><ManagementPageHeader eyebrow="RESOURCES" title="Bidding Rotation" description="Manage which resources you want to participate in." /><div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">The Resource Suite is not enabled for this guild.</div></div></main>;
  }
  return (
    <main className="hmdl-management min-h-screen bg-zinc-950 text-white">
      <div className="hmdl-page mx-auto max-w-5xl px-6 py-10">
        <ManagementPageHeader eyebrow="RESOURCES" title="My Bidding Rotation" description="Opt in or out of each resource's normal bidding rotation." />
        <RoocRotationPreferencesClient />
      </div>
    </main>
  );
}
