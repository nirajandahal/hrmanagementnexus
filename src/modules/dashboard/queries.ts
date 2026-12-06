import { AttendanceStatus, EmploymentStatus, LeaveRequestStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getUtcToday } from "@/lib/date";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getDashboardData(actor: SessionActor) {
  const orgId = await resolveActiveOrganizationId(actor);
  const today = getUtcToday();
  const currentYear = today.getUTCFullYear();

  const teamFilter =
    actor.role === Role.MANAGER && actor.employeeId
      ? {
          organizationId: orgId,
          OR: [{ managerId: actor.employeeId }, { id: actor.employeeId }],
        }
      : { organizationId: orgId };

  const leaveQueueFilter =
    actor.role === Role.SUPER_ADMIN
      ? {
          status: { in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.MANAGER_APPROVED] },
          employee: { organizationId: orgId },
        }
      : actor.role === Role.MANAGER && actor.employeeId
      ? {
          status: LeaveRequestStatus.PENDING,
          employee: { managerId: actor.employeeId },
        }
      : {
          status: { in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.MANAGER_APPROVED] },
          employeeId: actor.employeeId ?? "__NONE__",
        };

  const recentLeaveFilter =
    actor.role === Role.SUPER_ADMIN
      ? { employee: { organizationId: orgId } }
      : actor.role === Role.MANAGER && actor.employeeId
      ? { employee: { OR: [{ managerId: actor.employeeId }, { id: actor.employeeId }] } }
      : { employeeId: actor.employeeId ?? "__NONE__" };

  const [
    totalActiveEmployees,
    presentTodayCount,
    onLeaveTodayCount,
    pendingApprovalsCount,
    todayAttendance,
    myBalances,
    leaveTypes,
    recentLeaveRequests,
    todaysCheckIns,
    upcomingHolidays,
    latestNotices,
  ] = await Promise.all([
    prisma.employeeProfile.count({
      where: {
        status: { in: [EmploymentStatus.ACTIVE, EmploymentStatus.ON_LEAVE] },
        ...teamFilter,
      },
    }),
    prisma.attendanceLog.count({
      where: {
        date: today,
        status: { in: [AttendanceStatus.PRESENT, AttendanceStatus.HALF_DAY] },
        employee: teamFilter,
      },
    }),
    prisma.attendanceLog.count({
      where: {
        date: today,
        status: AttendanceStatus.ON_LEAVE,
        employee: teamFilter,
      },
    }),
    prisma.leaveRequest.count({
      where: leaveQueueFilter,
    }),
    actor.employeeId
      ? prisma.attendanceLog.findUnique({
          where: {
            employeeId_date: {
              employeeId: actor.employeeId,
              date: today,
            },
          },
        })
      : Promise.resolve(null),
    actor.employeeId
      ? prisma.leaveBalance.findMany({
          where: { employeeId: actor.employeeId, year: currentYear },
          include: { leaveType: true },
          orderBy: { leaveType: { name: "asc" } },
        })
      : Promise.resolve([]),
    prisma.leaveType.findMany({
      where: { organizationId: orgId, isActive: true },
      orderBy: { name: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: recentLeaveFilter,
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            employeeCode: true,
            department: { select: { name: true } },
          },
        },
        leaveType: { select: { name: true, color: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    prisma.attendanceLog.findMany({
      where: {
        date: today,
        clockIn: { not: null },
        ...(actor.role === Role.EMPLOYEE && actor.employeeId
          ? { employeeId: actor.employeeId }
          : { employee: teamFilter }),
      },
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            employeeCode: true,
            designation: true,
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { clockIn: "desc" },
      take: 8,
    }),
    prisma.publicHoliday.findMany({
      where: { organizationId: orgId, date: { gte: today } },
      orderBy: { date: "asc" },
      take: 3,
    }),
    prisma.companyNotice.findMany({
      where: { organizationId: orgId },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
  ]);

  return {
    kpis: {
      totalActiveEmployees,
      presentTodayCount,
      onLeaveTodayCount,
      pendingApprovalsCount,
      scopeLabel:
        actor.role === Role.SUPER_ADMIN
          ? "Company-wide"
          : actor.role === Role.MANAGER
          ? "Your Team"
          : "Personal & Org",
    },
    todayAttendance,
    myBalances,
    leaveTypes,
    recentLeaveRequests,
    todaysCheckIns,
    upcomingHolidays,
    latestNotices,
  };
}
