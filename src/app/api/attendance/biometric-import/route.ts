import { NextRequest, NextResponse } from "next/server";
import { AttendanceSource, Role, WorkMode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, AuthError, ForbiddenError } from "@/modules/auth/rbac";
import { parseIsoDateToUtc } from "@/lib/date";
import { calculateLabourActAttendance, NEPAL_DEFAULT_SHIFT } from "@/modules/attendance/labour-act";

export const dynamic = "force-dynamic";

/**
 * Biometric Device Punch Import Endpoint (HR Admin only)
 * Accepts JSON array: [{ employeeCode, date: "YYYY-MM-DD", clockIn: ISO, clockOut: ISO }]
 */
export async function POST(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();
    const entries: Array<{
      employeeCode: string;
      date: string;
      clockIn: string;
      clockOut: string;
    }> = Array.isArray(body?.entries) ? body.entries : [];

    if (entries.length === 0) {
      return NextResponse.json({ error: "No biometric entries provided." }, { status: 400 });
    }

    let imported = 0;

    for (const item of entries) {
      const emp = await prisma.employeeProfile.findUnique({
        where: { employeeCode: item.employeeCode.trim() },
      });
      if (!emp) continue;

      const dateOnly = parseIsoDateToUtc(item.date);
      const clockIn = new Date(item.clockIn);
      const clockOut = new Date(item.clockOut);
      if (Number.isNaN(clockIn.getTime()) || Number.isNaN(clockOut.getTime())) continue;

      const shift = await prisma.workShift.findFirst({
        where: { organizationId: emp.organizationId, isDefault: true },
      });

      const metrics = calculateLabourActAttendance(
        dateOnly,
        clockIn,
        clockOut,
        shift ?? NEPAL_DEFAULT_SHIFT
      );

      await prisma.attendanceLog.upsert({
        where: { employeeId_date: { employeeId: emp.id, date: dateOnly } },
        update: {
          clockIn,
          clockOut,
          breakMinutes: metrics.breakMinutes,
          totalMinutes: metrics.totalMinutes,
          lateMinutes: metrics.lateMinutes,
          earlyDepartureMinutes: metrics.earlyDepartureMinutes,
          overtimeMinutes: metrics.overtimeMinutes,
          status: metrics.status,
          source: AttendanceSource.BIOMETRIC,
          workMode: WorkMode.OFFICE,
        },
        create: {
          employeeId: emp.id,
          shiftId: shift?.id ?? null,
          date: dateOnly,
          clockIn,
          clockOut,
          breakMinutes: metrics.breakMinutes,
          totalMinutes: metrics.totalMinutes,
          lateMinutes: metrics.lateMinutes,
          earlyDepartureMinutes: metrics.earlyDepartureMinutes,
          overtimeMinutes: metrics.overtimeMinutes,
          status: metrics.status,
          source: AttendanceSource.BIOMETRIC,
          workMode: WorkMode.OFFICE,
        },
      });
      imported += 1;
    }

    return NextResponse.json({ imported }, { status: 200 });
  } catch (error) {
    if (error instanceof AuthError || error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    return NextResponse.json({ error: "Biometric import failed." }, { status: 500 });
  }
}
