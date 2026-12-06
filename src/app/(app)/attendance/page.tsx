import { requireAuth } from "@/modules/auth/rbac";
import { getAttendanceWorkspaceData } from "@/modules/attendance/queries";
import { AttendanceClient } from "@/components/attendance/attendance-client";
import { formatUtcDateIso } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams?: { month?: string; departmentId?: string; date?: string };
}) {
  const actor = await requireAuth();
  const now = new Date();
  let year = now.getUTCFullYear();
  let month = now.getUTCMonth() + 1;

  if (searchParams?.month && /^\d{4}-\d{2}$/.test(searchParams.month)) {
    const [y, m] = searchParams.month.split("-").map(Number);
    if (y >= 2000 && m >= 1 && m <= 12) {
      year = y;
      month = m;
    }
  }

  const departmentId = searchParams?.departmentId || "ALL";
  const dateIso =
    searchParams?.date && /^\d{4}-\d{2}-\d{2}$/.test(searchParams.date)
      ? searchParams.date
      : undefined;

  const data = await getAttendanceWorkspaceData(actor, {
    year,
    month,
    departmentId,
    dateIso,
  });

  return (
    <AttendanceClient
      year={data.year}
      month={data.month}
      daysInMonth={data.daysInMonth}
      selectedDateIso={data.selectedDateIso}
      departmentFilter={departmentId}
      departments={data.departments.map((d) => ({ id: d.id, name: d.name }))}
      holidayDays={data.holidayDays}
      matrixRows={data.matrixRows.map((row) => ({
        employee: {
          id: row.employee.id,
          employeeCode: row.employee.employeeCode,
          fullName: row.employee.fullName,
          designation: row.employee.designation,
          departmentName: row.employee.department.name,
        },
        summary: row.summary,
        days: row.days,
        dailyRecord: row.dailyRecord
          ? {
              clockInIso: row.dailyRecord.clockIn?.toISOString() ?? null,
              clockOutIso: row.dailyRecord.clockOut?.toISOString() ?? null,
              totalMinutes: row.dailyRecord.totalMinutes,
              lateMinutes: row.dailyRecord.lateMinutes,
              earlyDepartureMinutes: row.dailyRecord.earlyDepartureMinutes,
              overtimeMinutes: row.dailyRecord.overtimeMinutes,
              workMode: row.dailyRecord.workMode,
              status: row.dailyRecord.status,
              notes: row.dailyRecord.notes,
            }
          : null,
      }))}
      todayLog={
        data.todayLog
          ? {
              id: data.todayLog.id,
              clockIn: data.todayLog.clockIn?.toISOString() ?? null,
              clockOut: data.todayLog.clockOut?.toISOString() ?? null,
              totalMinutes: data.todayLog.totalMinutes,
              overtimeMinutes: data.todayLog.overtimeMinutes,
              breakMinutes: data.todayLog.breakMinutes,
              workMode: data.todayLog.workMode,
              status: data.todayLog.status,
            }
          : null
      }
      regularizations={data.regularizations.map((r) => ({
        id: r.id,
        employeeName: r.employee.fullName,
        employeeCode: r.employee.employeeCode,
        attendanceDateIso: formatUtcDateIso(r.attendanceDate),
        requestedClockInIso: r.requestedClockIn.toISOString(),
        requestedClockOutIso: r.requestedClockOut.toISOString(),
        workMode: r.workMode,
        reason: r.reason,
        status: r.status,
      }))}
      shifts={data.shifts}
      isMonthLocked={data.isMonthLocked}
      hasEmployeeProfile={Boolean(actor.employeeId)}
      canExportCsv={data.canExportCsv}
      canManualOverride={data.canManualOverride}
      canReviewRegularizations={data.canReviewRegularizations}
    />
  );
}
