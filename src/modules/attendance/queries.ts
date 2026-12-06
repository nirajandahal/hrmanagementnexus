import { AttendanceStatus, EmploymentStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getMonthRangeUtc, getUtcToday } from "@/lib/date";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export async function getTodayAttendanceForEmployee(employeeId: string | null) {
  if (!employeeId) return null;
  const today = getUtcToday();
  return prisma.attendanceLog.findUnique({
    where: {
      employeeId_date: {
        employeeId,
        date: today,
      },
    },
  });
}

export async function getAttendanceWorkspaceData(
  actor: SessionActor,
  params: {
    year: number;
    month: number;
    departmentId?: string;
    dateIso?: string;
  }
) {
  const orgId = await resolveActiveOrganizationId(actor);
  const { start, end, daysInMonth } = getMonthRangeUtc(params.year, params.month);
  const selectedDay = params.dateIso ? new Date(`${params.dateIso}T00:00:00.000Z`) : getUtcToday();

  const employeeWhere: Record<string, unknown> = {
    organizationId: orgId,
    status: { not: EmploymentStatus.TERMINATED },
  };

  if (actor.role === Role.EMPLOYEE) {
    employeeWhere.id = actor.employeeId ?? "__NONE__";
  } else if (actor.role === Role.MANAGER) {
    employeeWhere.OR = [
      { managerId: actor.employeeId ?? "__NONE__" },
      { id: actor.employeeId ?? "__NONE__" },
    ];
  }

  if (params.departmentId && params.departmentId !== "ALL") {
    employeeWhere.departmentId = params.departmentId;
  }

  const regWhere =
    actor.role === Role.SUPER_ADMIN
      ? { employee: { organizationId: orgId } }
      : actor.role === Role.MANAGER && actor.employeeId
      ? {
          employee: {
            OR: [{ managerId: actor.employeeId }, { id: actor.employeeId }],
          },
        }
      : { employeeId: actor.employeeId ?? "__NONE__" };

  const [employees, departments, monthLogs, holidays, todayLog, regularizations, shifts, monthLock] =
    await Promise.all([
      prisma.employeeProfile.findMany({
        where: employeeWhere,
        include: {
          department: { select: { id: true, name: true, code: true } },
        },
        orderBy: { employeeCode: "asc" },
      }),
      prisma.department.findMany({
        where: { organizationId: orgId },
        orderBy: { name: "asc" },
      }),
      prisma.attendanceLog.findMany({
        where: {
          date: { gte: start, lte: end },
          employee: employeeWhere,
        },
        orderBy: [{ date: "desc" }],
      }),
      prisma.publicHoliday.findMany({
        where: { organizationId: orgId, date: { gte: start, lte: end } },
        select: { date: true, name: true },
      }),
      getTodayAttendanceForEmployee(actor.employeeId),
      prisma.attendanceRegularization.findMany({
        where: regWhere,
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeCode: true,
              managerId: true,
              department: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.workShift.findMany({
        where: { organizationId: orgId },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      }),
      prisma.attendanceMonthLock.findUnique({
        where: {
          organizationId_year_month: {
            organizationId: orgId,
            year: params.year,
            month: params.month,
          },
        },
      }),
    ]);

  const dailyLogs = monthLogs.filter(
    (log) => log.date.toISOString().slice(0, 10) === selectedDay.toISOString().slice(0, 10)
  );

  const logsByEmployeeAndDay = new Map<
    string,
    { status: AttendanceStatus; totalMinutes: number; clockIn: Date | null; clockOut: Date | null }
  >();

  const monthlySummaryMap = new Map<
    string,
    { presentDays: number; halfDays: number; leaveDays: number; totalMinutes: number; overtimeMinutes: number }
  >();

  for (const emp of employees) {
    monthlySummaryMap.set(emp.id, {
      presentDays: 0,
      halfDays: 0,
      leaveDays: 0,
      totalMinutes: 0,
      overtimeMinutes: 0,
    });
  }

  for (const log of monthLogs) {
    const dayNum = log.date.getUTCDate();
    logsByEmployeeAndDay.set(`${log.employeeId}:${dayNum}`, {
      status: log.status,
      totalMinutes: log.totalMinutes,
      clockIn: log.clockIn,
      clockOut: log.clockOut,
    });

    const summary = monthlySummaryMap.get(log.employeeId);
    if (summary) {
      if (log.status === AttendanceStatus.PRESENT) summary.presentDays += 1;
      else if (log.status === AttendanceStatus.HALF_DAY) summary.halfDays += 1;
      else if (log.status === AttendanceStatus.ON_LEAVE) summary.leaveDays += 1;
      summary.totalMinutes += log.totalMinutes;
      summary.overtimeMinutes += log.overtimeMinutes;
    }
  }

  const matrixRows = employees.map((emp) => {
    const summary = monthlySummaryMap.get(emp.id) ?? {
      presentDays: 0,
      halfDays: 0,
      leaveDays: 0,
      totalMinutes: 0,
      overtimeMinutes: 0,
    };

    const days: Array<{
      day: number;
      status: AttendanceStatus | null;
      totalMinutes: number;
    }> = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const cell = logsByEmployeeAndDay.get(`${emp.id}:${d}`);
      days.push({
        day: d,
        status: cell?.status ?? null,
        totalMinutes: cell?.totalMinutes ?? 0,
      });
    }

    const dailyRecord = dailyLogs.find((l) => l.employeeId === emp.id) ?? null;

    return {
      employee: emp,
      summary,
      days,
      dailyRecord,
    };
  });

  return {
    year: params.year,
    month: params.month,
    daysInMonth,
    selectedDateIso: selectedDay.toISOString().slice(0, 10),
    departments,
    holidayDays: holidays.map((h) => ({ day: h.date.getUTCDate(), name: h.name })),
    matrixRows,
    todayLog,
    regularizations,
    shifts,
    isMonthLocked: monthLock?.isLocked ?? false,
    canExportCsv: actor.role === Role.SUPER_ADMIN,
    canManualOverride: actor.role === Role.SUPER_ADMIN,
    canReviewRegularizations: actor.role === Role.SUPER_ADMIN || actor.role === Role.MANAGER,
  };
}
