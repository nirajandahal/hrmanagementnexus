import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getSeparationsWorkspaceData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);

  const whereClause =
    actor.role === Role.SUPER_ADMIN
      ? { employee: { organizationId: orgId } }
      : actor.role === Role.MANAGER && actor.employeeId
      ? {
          employee: {
            OR: [{ managerId: actor.employeeId }, { id: actor.employeeId }],
          },
        }
      : { employeeId: actor.employeeId ?? "__NONE__" };

  const [separations, employees] = await Promise.all([
    prisma.separationRequest.findMany({
      where: whereClause,
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            joiningDate: true,
            noticePeriodDays: true,
            baseSalaryMinor: true,
            currency: true,
            managerId: true,
            department: { select: { name: true } },
            leaveBalances: {
              where: { year: new Date().getUTCFullYear() },
              include: { leaveType: { select: { name: true, allowEncashment: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    actor.role === Role.SUPER_ADMIN
      ? prisma.employeeProfile.findMany({
          where: { organizationId: orgId, status: { not: "TERMINATED" } },
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            noticePeriodDays: true,
          },
          orderBy: { employeeCode: "asc" },
        })
      : Promise.resolve([]),
  ]);

  return {
    separations,
    employees,
    actorRole: actor.role,
    actorEmployeeId: actor.employeeId,
  };
}
