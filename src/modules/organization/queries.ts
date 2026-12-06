import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getOrganizationWorkspaceData(actor: SessionActor) {
  const activeOrgId = await resolveActiveOrganizationId(actor);

  const [group, allCompanies, activeCompany] = await Promise.all([
    prisma.organizationGroup.findFirst(),
    prisma.organization.findMany({
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
      include: {
        _count: {
          select: {
            employees: true,
            branches: true,
            departments: true,
          },
        },
      },
    }),
    prisma.organization.findUnique({
      where: { id: activeOrgId },
      include: {
        branches: { orderBy: [{ isHeadOffice: "desc" }, { name: "asc" }] },
        departments: {
          orderBy: { name: "asc" },
          include: { _count: { select: { employees: true } } },
        },
        designations: {
          orderBy: [{ level: "asc" }, { title: "asc" }],
          include: { _count: { select: { employees: true } } },
        },
        workShifts: { orderBy: [{ isDefault: "desc" }, { name: "asc" }] },
      },
    }),
  ]);

  return {
    group,
    allCompanies,
    activeCompany,
    activeOrgId,
  };
}
