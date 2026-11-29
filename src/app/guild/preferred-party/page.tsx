import { redirect } from "next/navigation";
import { requirePageAuth, hasPermission } from "@/lib/auth";
import PreferredPartyClient from "./PreferredPartyClient";

export default async function PreferredPartyPage() {
  const auth = await requirePageAuth();
  if (!hasPermission(auth.role, "members.view")) redirect("/");
  return <PreferredPartyClient />;
}
