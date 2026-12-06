import { redirect } from "next/navigation";
import { getSessionActor } from "@/modules/auth/rbac";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const actor = await getSessionActor();
  if (actor) {
    redirect("/dashboard");
  }
  redirect("/login");
}
