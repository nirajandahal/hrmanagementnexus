import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getEssWorkspaceData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);
  const currentYear = new Date().getUTCFullYear();

  const [
    employee,
    notices,
    myHrRequests,
    teamHrRequests,
    myPayslips,
    myAppraisals,
    myDocuments,
  ] = await Promise.all([
    actor.employeeId
      ? prisma.employeeProfile.findUnique({
          where: { id: actor.employeeId },
          include: {
            department: { select: { name: true } },
            branch: { select: { name: true, city: true } },
            manager: { select: { fullName: true, employeeCode: true } },
          },
        })
      : Promise.resolve(null),
    prisma.companyNotice.findMany({
      where: { organizationId: orgId },
      include: { publishedBy: { select: { fullName: true, designation: true } } },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 20,
    }),
    actor.employeeId
      ? prisma.hrRequest.findMany({
          where: { employeeId: actor.employeeId },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    actor.role === Role.SUPER_ADMIN
      ? prisma.hrRequest.findMany({
          where: { employee: { organizationId: orgId } },
          include: {
            employee: {
              select: {
                id: true,
                fullName: true,
                employeeCode: true,
                department: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : actor.role === Role.MANAGER && actor.employeeId
      ? prisma.hrRequest.findMany({
          where: { employee: { managerId: actor.employeeId } },
          include: {
            employee: {
              select: {
                id: true,
                fullName: true,
                employeeCode: true,
                department: { select: { name: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    actor.employeeId
      ? prisma.payslip.findMany({
          where: { employeeId: actor.employeeId },
          include: {
            payrollRun: { select: { status: true } },
          },
          orderBy: [{ year: "desc" }, { month: "desc" }],
        })
      : Promise.resolve([]),
    actor.employeeId
      ? prisma.performanceAppraisal.findMany({
          where: { employeeId: actor.employeeId },
          include: { cycle: { select: { title: true, startDate: true, endDate: true } } },
          orderBy: { updatedAt: "desc" },
        })
      : Promise.resolve([]),
    actor.employeeId
      ? prisma.document.findMany({
          where: { employeeId: actor.employeeId },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
  ]);

  // Annual tax & SSF aggregates
  const yearPayslips = myPayslips.filter((p) => p.year === currentYear);
  const annualSummary = yearPayslips.reduce(
    (acc, p) => {
      acc.grossMinor += p.grossSalaryMinor;
      acc.taxMinor += p.incomeTaxMinor;
      acc.empSsfMinor += p.employeeSsfMinor;
      acc.erSsfMinor += p.employerSsfMinor;
      acc.netMinor += p.netSalaryMinor;
      return acc;
    },
    { grossMinor: 0, taxMinor: 0, empSsfMinor: 0, erSsfMinor: 0, netMinor: 0 }
  );

  return {
    currentYear,
    employee,
    notices,
    myHrRequests,
    teamHrRequests,
    myPayslips,
    myAppraisals,
    myDocuments,
    annualSummary,
    canPublishNotices: actor.role === Role.SUPER_ADMIN,
    canReviewHrRequests: actor.role === Role.SUPER_ADMIN || actor.role === Role.MANAGER,
  };
}
