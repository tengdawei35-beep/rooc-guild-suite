import { requirePageAuth, hasPermission } from "@/lib/auth";
import { hasGuildModule, isRoocGuild, RESOURCE_SUITE_MODULE } from "@/lib/auth/modules";
import { prisma } from "@/lib/prisma";
import ManagementPageHeader from "@/app/ManagementPageHeader";

export default async function RoocRotationOverviewPage() {
  const auth = await requirePageAuth();
  if (!(await isRoocGuild(auth.guild.id))) return <main className="hmdl-management min-h-screen bg-zinc-950 text-white"><div className="hmdl-page mx-auto max-w-7xl px-6 py-10"><ManagementPageHeader eyebrow="RESOURCES" title="Bidding Rotation" description="Review member participation by resource." /><p className="mt-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">This overview is available to ROOC guilds only.</p></div></main>;
  if (!(await hasGuildModule(auth.guild.id, RESOURCE_SUITE_MODULE))) return <main className="hmdl-management min-h-screen bg-zinc-950 text-white"><div className="hmdl-page mx-auto max-w-7xl px-6 py-10"><ManagementPageHeader eyebrow="RESOURCES" title="Bidding Rotation" description="Review member participation by resource." /><p className="mt-6 rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-sm text-zinc-400">The Resource Suite is not enabled for this guild.</p></div></main>;
  if (!hasPermission(auth.role, "allocation.view")) return <main className="hmdl-management min-h-screen bg-zinc-950 text-white"><div className="hmdl-page mx-auto max-w-7xl px-6 py-10"><ManagementPageHeader eyebrow="RESOURCES" title="Bidding Rotation" description="Review member participation by resource." /><p className="mt-6 rounded-xl border border-red-900 bg-zinc-900 p-6 text-sm text-red-300">You do not have permission to view allocation information.</p></div></main>;

  const [members, resources, optOuts] = await Promise.all([
    prisma.guildMember.findMany({ where: { guildId: auth.guild.id, active: true }, orderBy: { characterName: "asc" }, select: { id: true, characterName: true, discordUsername: true, eligible: true } }),
    prisma.resource.findMany({ where: { guildId: auth.guild.id, active: true }, orderBy: [{ type: "asc" }, { name: "asc" }], select: { id: true, name: true, type: true } }),
    prisma.roocResourceRotationPreference.findMany({ where: { member: { guildId: auth.guild.id, active: true }, optedIn: false }, select: { memberId: true, resourceId: true } }),
  ]);
  const optedOut = new Set(optOuts.map((item) => `${item.memberId}:${item.resourceId}`));
  return (
    <main className="hmdl-management min-h-screen bg-zinc-950 text-white">
      <div className="hmdl-page mx-auto max-w-7xl px-6 py-10">
        <ManagementPageHeader eyebrow="RESOURCES" title="Bidding Rotation Overview" description="See which active guild members have opted out of each resource's normal bidding rotation." />
        <div className="mt-6 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-950/70 text-left text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-4 py-3">Member</th>{resources.map((resource) => <th key={resource.id} className="min-w-36 px-4 py-3 text-center">{resource.name}</th>)}</tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {members.map((member) => <tr key={member.id} className="hover:bg-zinc-800/40"><td className="whitespace-nowrap px-4 py-3"><div className="font-medium text-zinc-200">{member.characterName || "Unnamed character"}</div><div className="text-xs text-zinc-500">{member.discordUsername || (member.eligible ? "Eligible" : "Not eligible")}</div></td>{resources.map((resource) => { const isOptedOut = optedOut.has(`${member.id}:${resource.id}`); return <td key={resource.id} className="px-4 py-3 text-center"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${isOptedOut ? "bg-zinc-800 text-zinc-400" : "bg-emerald-950/50 text-emerald-300"}`}>{isOptedOut ? "Opted out" : "Opted in"}</span></td>; })}</tr>)}
              {members.length === 0 && <tr><td colSpan={resources.length + 1} className="px-4 py-10 text-center text-zinc-500">No active members found.</td></tr>}
              {resources.length === 0 && members.length > 0 && <tr><td colSpan={1} className="px-4 py-10 text-center text-zinc-500">No active resources found.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-zinc-500">New and existing members are opted in by default. Existing reservations and recovery allocations are not affected by these preferences.</p>
      </div>
    </main>
  );
}
