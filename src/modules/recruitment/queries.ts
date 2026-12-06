import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getRecruitmentWorkspaceData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);

  const [manpowerRequests, vacancies, departments] = await Promise.all([
    prisma.manpowerRequest.findMany({
      where: { organizationId: orgId },
      include: {
        department: { select: { id: true, name: true } },
        requestedBy: { select: { id: true, fullName: true, employeeCode: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.jobVacancy.findMany({
      where: { organizationId: orgId },
      include: {
        department: { select: { id: true, name: true } },
        applications: {
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.department.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    organizationId: orgId,
    manpowerRequests,
    vacancies,
    departments,
    canApproveHr: actor.role === Role.SUPER_ADMIN,
    canApproveDept: actor.role === Role.SUPER_ADMIN || actor.role === Role.MANAGER,
  };
}
