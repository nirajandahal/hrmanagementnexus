import { LeaveRequestStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { SessionActor, canManageLeaveRequest } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getLeaveManagementData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);
  const currentYear = new Date().getUTCFullYear();

  const [org, leaveTypes, publicHolidays, myBalances, myRequests, myEncashments, allEncashments, calendarLeaves] =
    await Promise.all([
      prisma.organization.findUnique({
        where: { id: orgId },
        select: { weeklyHolidayDay: true },
      }),
      prisma.leaveType.findMany({
        where: { organizationId: orgId, isActive: true },
        orderBy: { name: "asc" },
      }),
      prisma.publicHoliday.findMany({
        where: { organizationId: orgId, year: { gte: currentYear } },
        orderBy: { date: "asc" },
      }),
      actor.employeeId
        ? prisma.leaveBalance.findMany({
            where: { employeeId: actor.employeeId, year: currentYear },
            include: { leaveType: true },
            orderBy: { leaveType: { name: "asc" } },
          })
        : Promise.resolve([]),
      actor.employeeId
        ? prisma.leaveRequest.findMany({
            where: { employeeId: actor.employeeId },
            include: {
              leaveType: true,
              reviewedBy: { select: { id: true, fullName: true, employeeCode: true } },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      actor.employeeId
        ? prisma.leaveEncashmentRequest.findMany({
            where: { employeeId: actor.employeeId },
            include: { leaveType: { select: { name: true } } },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      actor.role === Role.SUPER_ADMIN
        ? prisma.leaveEncashmentRequest.findMany({
            where: { employee: { organizationId: orgId } },
            include: {
              leaveType: { select: { name: true } },
              employee: { select: { fullName: true, employeeCode: true } },
            },
            orderBy: { createdAt: "desc" },
          })
        : Promise.resolve([]),
      prisma.leaveRequest.findMany({
        where: {
          employee: { organizationId: orgId },
          status: {
            in: [
              LeaveRequestStatus.APPROVED,
              LeaveRequestStatus.PENDING,
              LeaveRequestStatus.MANAGER_APPROVED,
            ],
          },
        },
        include: {
          employee: { select: { fullName: true, employeeCode: true } },
          leaveType: { select: { name: true, color: true } },
        },
        orderBy: { startDate: "asc" },
      }),
    ]);

  let approvalQueue: Array<{
    id: string;
    startDate: Date;
    endDate: Date;
    businessDays: number;
    isHalfDay: boolean;
    isEmergency: boolean;
    reason: string;
    status: LeaveRequestStatus;
    reviewComment: string | null;
    createdAt: Date;
    reviewedAt: Date | null;
    leaveType: { id: string; name: string; code: string; color: string };
    employee: {
      id: string;
      fullName: string;
      employeeCode: string;
      designation: string;
      managerId: string | null;
      department: { name: string };
    };
    reviewedBy: { id: string; fullName: string } | null;
    remainingBalance: number | null;
  }> = [];

  if (actor.role === Role.SUPER_ADMIN || actor.role === Role.MANAGER) {
    const queueWhere =
      actor.role === Role.SUPER_ADMIN
        ? { employee: { organizationId: orgId } }
        : {
            employee: {
              managerId: actor.employeeId ?? "__NONE__",
            },
          };

    const rawRequests = await prisma.leaveRequest.findMany({
      where: queueWhere,
      include: {
        leaveType: { select: { id: true, name: true, code: true, color: true } },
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
        reviewedBy: { select: { id: true, fullName: true } },
      },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    });

    const balances = await prisma.leaveBalance.findMany({
      where: { year: currentYear },
      select: { employeeId: true, leaveTypeId: true, remaining: true },
    });

    const balanceMap = new Map<string, number>();
    for (const b of balances) {
      balanceMap.set(`${b.employeeId}:${b.leaveTypeId}`, b.remaining);
    }

    approvalQueue = rawRequests
      .filter((r) => canManageLeaveRequest(actor, r.employee))
      .map((r) => ({
        ...r,
        remainingBalance: balanceMap.get(`${r.employeeId}:${r.leaveTypeId}`) ?? null,
      }));
  }

  return {
    currentYear,
    weeklyHolidayDay: org?.weeklyHolidayDay ?? 6,
    leaveTypes,
    publicHolidays,
    myBalances,
    myRequests,
    myEncashments,
    allEncashments,
    calendarLeaves,
    approvalQueue,
    canReviewQueue: actor.role === Role.SUPER_ADMIN || actor.role === Role.MANAGER,
    isAdmin: actor.role === Role.SUPER_ADMIN,
  };
}
