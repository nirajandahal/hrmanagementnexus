import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getPoliciesAndHolidaysData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);

  const [holidays, leaveTypes, departments, organization] = await Promise.all([
    prisma.publicHoliday.findMany({
      where: { organizationId: orgId },
      orderBy: { date: "asc" },
    }),
    prisma.leaveType.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { leaveRequests: true } },
      },
    }),
    prisma.department.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
      include: {
        _count: { select: { employees: true } },
      },
    }),
    prisma.organization.findUnique({ where: { id: orgId } }),
  ]);

  return {
    holidays,
    leaveTypes,
    departments,
    organization,
    isAdmin: actor.role === Role.SUPER_ADMIN,
  };
}
