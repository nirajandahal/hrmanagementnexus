import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, LeaveRequestStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, AuthError, ForbiddenError } from "@/modules/auth/rbac";
import { addUtcDays, getMonthRangeUtc, toUtcDateOnly } from "@/lib/date";
import { formatMinutesDecimal, sanitizeCsvCell } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);

    const monthParam = req.nextUrl.searchParams.get("month");
    const now = new Date();
    let year = now.getUTCFullYear();
    let month = now.getUTCMonth() + 1;

    if (monthParam) {
      const match = /^(\d{4})-(\d{2})$/.exec(monthParam);
      if (!match) {
        return NextResponse.json({ error: "Invalid month parameter. Expected YYYY-MM." }, { status: 400 });
      }
      year = Number(match[1]);
      month = Number(match[2]);
      if (month < 1 || month > 12) {
        return NextResponse.json({ error: "Month must be between 01 and 12." }, { status: 400 });
      }
    }

    const { start, end } = getMonthRangeUtc(year, month);

    const [employees, attendanceLogs, approvedLeaves, holidays] = await Promise.all([
      prisma.employeeProfile.findMany({
        where: { status: { not: "TERMINATED" } },
        include: { department: { select: { name: true } } },
        orderBy: { employeeCode: "asc" },
      }),
      prisma.attendanceLog.findMany({
        where: {
          date: { gte: start, lte: end },
        },
      }),
      prisma.leaveRequest.findMany({
        where: {
          status: LeaveRequestStatus.APPROVED,
          startDate: { lte: end },
          endDate: { gte: start },
        },
      }),
      prisma.publicHoliday.findMany({
        where: {
          date: { gte: start, lte: end },
        },
      }),
    ]);

    const holidaySet = new Set(holidays.map((h) => toUtcDateOnly(h.date).getTime()));

    const logsByEmp = new Map<string, typeof attendanceLogs>();
    for (const log of attendanceLogs) {
      const existing = logsByEmp.get(log.employeeId) ?? [];
      existing.push(log);
      logsByEmp.set(log.employeeId, existing);
    }

    const leavesByEmp = new Map<string, typeof approvedLeaves>();
    for (const leave of approvedLeaves) {
      const existing = leavesByEmp.get(leave.employeeId) ?? [];
      existing.push(leave);
      leavesByEmp.set(leave.employeeId, existing);
    }

    const headers = [
      "Employee Code",
      "Full Name",
      "Department",
      "Total Days Present",
      "Total Hours Worked",
      "Approved Leave Days",
    ];

    const rows: string[] = [headers.map(sanitizeCsvCell).join(",")];

    for (const emp of employees) {
      const empLogs = logsByEmp.get(emp.id) ?? [];
      let daysPresent = 0;
      let totalMinutes = 0;

      for (const log of empLogs) {
        if (log.status === AttendanceStatus.PRESENT) {
          daysPresent += 1;
        } else if (log.status === AttendanceStatus.HALF_DAY) {
          daysPresent += 0.5;
        }
        totalMinutes += log.totalMinutes;
      }

      // Compute approved leave business days strictly falling inside this month
      const empLeaves = leavesByEmp.get(emp.id) ?? [];
      const leaveDaysSet = new Set<number>();
      for (const reqItem of empLeaves) {
        let cursor = toUtcDateOnly(reqItem.startDate < start ? start : reqItem.startDate);
        const rangeEnd = toUtcDateOnly(reqItem.endDate > end ? end : reqItem.endDate);
        while (cursor <= rangeEnd) {
          const dow = cursor.getUTCDay();
          const ts = cursor.getTime();
          if (dow !== 0 && dow !== 6 && !holidaySet.has(ts)) {
            leaveDaysSet.add(ts);
          }
          cursor = addUtcDays(cursor, 1);
        }
      }

      const row = [
        emp.employeeCode,
        emp.fullName,
        emp.department.name,
        daysPresent.toFixed(1).replace(/\.0$/, ""),
        formatMinutesDecimal(totalMinutes),
        leaveDaysSet.size,
      ];

      rows.push(row.map(sanitizeCsvCell).join(","));
    }

    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    const csvBody = rows.join("\r\n");

    return new NextResponse(csvBody, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="nexus-hrms-attendance-${monthStr}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof AuthError || error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Failed to export attendance report." }, { status: 500 });
  }
}
