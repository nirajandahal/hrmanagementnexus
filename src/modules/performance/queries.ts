import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getPerformanceWorkspaceData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);

  const employeeFilter =
    actor.role === Role.SUPER_ADMIN
      ? { organizationId: orgId }
      : actor.role === Role.MANAGER && actor.employeeId
      ? {
          organizationId: orgId,
          OR: [{ managerId: actor.employeeId }, { id: actor.employeeId }],
        }
      : { id: actor.employeeId ?? "__NONE__" };

  const [cycles, employees, goals, appraisals] = await Promise.all([
    prisma.performanceCycle.findMany({
      where: { organizationId: orgId },
      orderBy: { startDate: "desc" },
    }),
    prisma.employeeProfile.findMany({
      where: { ...employeeFilter, status: { not: "TERMINATED" } },
      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        designation: true,
        managerId: true,
        department: { select: { name: true } },
      },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.employeeGoalKpi.findMany({
      where: { employee: employeeFilter },
      include: {
        cycle: { select: { title: true } },
        employee: { select: { id: true, fullName: true, employeeCode: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.performanceAppraisal.findMany({
      where: { employee: employeeFilter },
      include: {
        cycle: { select: { title: true } },
        employee: {
          select: {
            id: true,
            fullName: true,
            employeeCode: true,
            designation: true,
            managerId: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  return {
    cycles,
    employees,
    goals,
    appraisals,
    canManageCycles: actor.role === Role.SUPER_ADMIN,
    canReviewTeam: actor.role === Role.SUPER_ADMIN || actor.role === Role.MANAGER,
  };
}
