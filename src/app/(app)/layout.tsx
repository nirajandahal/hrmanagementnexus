import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getSessionActor();
  if (!actor) {
    redirect("/login");
  }

  let activeCompanyName: string | undefined;
  try {
    const activeOrgId = await resolveActiveOrganizationId(actor);
    const org = await prisma.organization.findUnique({
      where: { id: activeOrgId },
      select: { name: true },
    });
    activeCompanyName = org?.name;
  } catch {
    activeCompanyName = undefined;
  }

  return (
    <AppShell
      user={{
        name: actor.name,
        email: actor.email,
        role: actor.role,
        employeeCode: actor.employeeCode,
        employeeId: actor.employeeId,
      }}
      activeCompanyName={activeCompanyName}
    >
      {children}
    </AppShell>
  );
}
