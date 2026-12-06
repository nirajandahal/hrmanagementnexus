import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/modules/auth/rbac";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const actor = await requireAuth();

  const [employee, organization] = await Promise.all([
    actor.employeeId
      ? prisma.employeeProfile.findUnique({
          where: { id: actor.employeeId },
          select: {
            fullName: true,
            email: true,
            phone: true,
            emergencyContact: true,
          },
        })
      : Promise.resolve(null),
    actor.organizationId
      ? prisma.organization.findUnique({
          where: { id: actor.organizationId },
          select: { id: true, name: true, currency: true, timezone: true },
        })
      : prisma.organization.findFirst({
          select: { id: true, name: true, currency: true, timezone: true },
        }),
  ]);

  return (
    <SettingsClient
      profile={
        employee
          ? {
              fullName: employee.fullName,
              email: employee.email,
              phone: employee.phone ?? "",
              emergencyContact: employee.emergencyContact ?? "",
            }
          : null
      }
      organization={organization}
      isSuperAdmin={actor.role === Role.SUPER_ADMIN}
    />
  );
}
