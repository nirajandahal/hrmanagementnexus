import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getPayrollWorkspaceData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);

  const [organization, salaryComponents, payrollRuns, activeEmployeesCount] = await Promise.all([
    prisma.organization.findUnique({ where: { id: orgId } }),
    prisma.salaryComponent.findMany({
      where: { organizationId: orgId },
      orderBy: [{ type: "asc" }, { isBasicComponent: "desc" }, { name: "asc" }],
    }),
    prisma.payrollRun.findMany({
      where: { organizationId: orgId },
      include: {
        payslips: {
          include: {
            employee: {
              select: {
                id: true,
                employeeCode: true,
                fullName: true,
                designation: true,
                bankName: true,
                bankAccountNumber: true,
                ssfNumber: true,
                department: { select: { name: true } },
              },
            },
          },
          orderBy: { employee: { employeeCode: "asc" } },
        },
      },
      orderBy: [{ year: "desc" }, { month: "desc" }],
    }),
    prisma.employeeProfile.count({
      where: { organizationId: orgId, status: { not: "TERMINATED" } },
    }),
  ]);

  return {
    organization,
    salaryComponents,
    payrollRuns,
    activeEmployeesCount,
  };
}
