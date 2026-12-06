"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  AttendanceSource,
  AttendanceStatus,
  RegularizationStatus,
  Role,
  WorkMode,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addUtcDays, getUtcToday, parseIsoDateToUtc } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";
import { calculateLabourActAttendance, NEPAL_DEFAULT_SHIFT } from "./labour-act";

const manualAttendanceSchema = z.object({
  employeeId: z.string().min(1),
  dateIso: z.string().min(1),
  status: z.nativeEnum(AttendanceStatus),
  totalMinutes: z.coerce.number().int().min(0).max(1440),
  overtimeMinutes: z.coerce.number().int().min(0).max(240).optional(),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

const regularizationSchema = z.object({
  attendanceDate: z.string().min(1),
  requestedClockInTime: z.string().min(1), // HH:MM
  requestedClockOutTime: z.string().min(1), // HH:MM
  workMode: z.nativeEnum(WorkMode).default(WorkMode.OFFICE),
  reason: z.string().trim().min(5).max(400),
});

const shiftSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  breakMinutes: z.coerce.number().int().min(0).max(120).default(30),
  normalDailyMinutes: z.coerce.number().int().min(60).max(600).default(480),
  maxDailyOvertimeMinutes: z.coerce.number().int().min(0).max(240).default(240),
});

export async function clockInAction(options?: {
  workMode?: WorkMode;
  source?: AttendanceSource;
  gpsLat?: number;
  gpsLng?: number;
  gpsLocationLabel?: string;
}): Promise<ActionResult<{ clockIn: string }>> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) {
      throw new ForbiddenError("No employee profile associated with this account.");
    }

    const today = getUtcToday();
    const now = new Date();

    const [existing, emp] = await Promise.all([
      prisma.attendanceLog.findUnique({
        where: { employeeId_date: { employeeId: actor.employeeId, date: today } },
      }),
      prisma.employeeProfile.findUnique({
        where: { id: actor.employeeId },
        select: { organizationId: true },
      }),
    ]);

    if (existing) {
      if (existing.status === AttendanceStatus.ON_LEAVE) {
        return { success: false, error: "You are marked as On Leave today." };
      }
      if (existing.clockIn && !existing.clockOut) {
        return { success: false, error: "You already have an active clock-in session today." };
      }
      if (existing.clockOut) {
        return { success: false, error: "Today's attendance session is already completed." };
      }
    }

    const shift = emp
      ? await prisma.workShift.findFirst({
          where: { organizationId: emp.organizationId, isDefault: true },
        })
      : null;

    const record = await prisma.attendanceLog.upsert({
      where: { employeeId_date: { employeeId: actor.employeeId, date: today } },
      update: {
        clockIn: now,
        shiftId: shift?.id ?? null,
        status: AttendanceStatus.PRESENT,
        workMode: options?.workMode ?? WorkMode.OFFICE,
        source: options?.source ?? AttendanceSource.WEB,
        gpsLat: options?.gpsLat ?? null,
        gpsLng: options?.gpsLng ?? null,
        gpsLocationLabel: options?.gpsLocationLabel ?? null,
      },
      create: {
        employeeId: actor.employeeId,
        shiftId: shift?.id ?? null,
        date: today,
        clockIn: now,
        totalMinutes: 0,
        status: AttendanceStatus.PRESENT,
        workMode: options?.workMode ?? WorkMode.OFFICE,
        source: options?.source ?? AttendanceSource.WEB,
        gpsLat: options?.gpsLat ?? null,
        gpsLng: options?.gpsLng ?? null,
        gpsLocationLabel: options?.gpsLocationLabel ?? null,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/attendance");
    return actionSuccess(
      { clockIn: (record.clockIn ?? now).toISOString() },
      "Clocked in successfully."
    );
  } catch (error) {
    return actionError(error);
  }
}

export async function clockOutAction(): Promise<
  ActionResult<{ totalMinutes: number; overtimeMinutes: number; status: AttendanceStatus }>
> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) {
      throw new ForbiddenError("No employee profile associated with this account.");
    }

    const today = getUtcToday();
    const now = new Date();

    const existing = await prisma.attendanceLog.findUnique({
      where: { employeeId_date: { employeeId: actor.employeeId, date: today } },
      include: { shift: true },
    });

    if (!existing || !existing.clockIn) {
      return { success: false, error: "You have not clocked in yet today." };
    }

    if (existing.clockOut) {
      return { success: false, error: "You have already clocked out for today." };
    }

    // Check weekly overtime already logged in current 7-day window for Labour Act 24h cap
    const weekStart = addUtcDays(today, -today.getUTCDay());
    const weekLogs = await prisma.attendanceLog.findMany({
      where: {
        employeeId: actor.employeeId,
        date: { gte: weekStart, lt: today },
      },
      select: { overtimeMinutes: true },
    });
    const weeklyOtUsed = weekLogs.reduce((sum, l) => sum + l.overtimeMinutes, 0);

    const metrics = calculateLabourActAttendance(
      today,
      existing.clockIn,
      now,
      existing.shift ?? NEPAL_DEFAULT_SHIFT,
      weeklyOtUsed
    );

    const status =
      metrics.status === "HALF_DAY" ? AttendanceStatus.HALF_DAY : AttendanceStatus.PRESENT;

    await prisma.attendanceLog.update({
      where: { id: existing.id },
      data: {
        clockOut: now,
        breakMinutes: metrics.breakMinutes,
        totalMinutes: metrics.totalMinutes,
        lateMinutes: metrics.lateMinutes,
        earlyDepartureMinutes: metrics.earlyDepartureMinutes,
        overtimeMinutes: metrics.overtimeMinutes,
        status,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/attendance");
    return actionSuccess(
      { totalMinutes: metrics.totalMinutes, overtimeMinutes: metrics.overtimeMinutes, status },
      "Clocked out successfully."
    );
  } catch (error) {
    return actionError(error);
  }
}

export async function upsertAttendanceLogAction(
  input: z.infer<typeof manualAttendanceSchema>
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const data = manualAttendanceSchema.parse(input);
    const date = parseIsoDateToUtc(data.dateIso);

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: data.employeeId },
      select: { organizationId: true },
    });
    if (!emp) return { success: false, error: "Employee not found." };

    const lock = await prisma.attendanceMonthLock.findUnique({
      where: {
        organizationId_year_month: {
          organizationId: emp.organizationId,
          year: date.getUTCFullYear(),
          month: date.getUTCMonth() + 1,
        },
      },
    });
    if (lock?.isLocked) {
      return { success: false, error: "This attendance month is locked for payroll." };
    }

    await prisma.attendanceLog.upsert({
      where: { employeeId_date: { employeeId: data.employeeId, date } },
      update: {
        status: data.status,
        totalMinutes: data.totalMinutes,
        overtimeMinutes: data.overtimeMinutes ?? 0,
        source: AttendanceSource.MANUAL,
        notes: data.notes || null,
      },
      create: {
        employeeId: data.employeeId,
        date,
        status: data.status,
        totalMinutes: data.totalMinutes,
        overtimeMinutes: data.overtimeMinutes ?? 0,
        source: AttendanceSource.MANUAL,
        notes: data.notes || null,
      },
    });

    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return actionSuccess(undefined, "Attendance record saved.");
  } catch (error) {
    return actionError(error);
  }
}

export async function submitRegularizationAction(
  input: z.infer<typeof regularizationSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) throw new ForbiddenError("Employee profile required.");
    const data = regularizationSchema.parse(input);

    const dateOnly = parseIsoDateToUtc(data.attendanceDate);
    const clockIn = new Date(`${data.attendanceDate}T${data.requestedClockInTime}:00.000Z`);
    const clockOut = new Date(`${data.attendanceDate}T${data.requestedClockOutTime}:00.000Z`);

    if (clockOut <= clockIn) {
      return { success: false, error: "Clock-out time must be after clock-in time." };
    }

    await prisma.attendanceRegularization.create({
      data: {
        employeeId: actor.employeeId,
        attendanceDate: dateOnly,
        requestedClockIn: clockIn,
        requestedClockOut: clockOut,
        workMode: data.workMode,
        reason: data.reason,
        status: RegularizationStatus.PENDING,
      },
    });

    revalidatePath("/attendance");
    return actionSuccess(undefined, "Attendance regularization request submitted.");
  } catch (error) {
    return actionError(error);
  }
}

export async function reviewRegularizationAction(
  id: string,
  decision: "APPROVE" | "REJECT",
  comment?: string
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const reg = await prisma.attendanceRegularization.findUnique({
      where: { id },
      include: { employee: { select: { id: true, managerId: true, organizationId: true } } },
    });
    if (!reg) return { success: false, error: "Regularization request not found." };

    if (actor.role === Role.MANAGER && reg.employee.managerId !== actor.employeeId) {
      throw new ForbiddenError("You can only review regularizations for direct reports.");
    }

    if (decision === "REJECT") {
      await prisma.attendanceRegularization.update({
        where: { id },
        data: { status: RegularizationStatus.REJECTED, reviewComment: comment || null },
      });
      revalidatePath("/attendance");
      return actionSuccess(undefined, "Regularization request rejected.");
    }

    if (actor.role === Role.MANAGER && reg.status === RegularizationStatus.PENDING) {
      await prisma.attendanceRegularization.update({
        where: { id },
        data: {
          status: RegularizationStatus.MANAGER_APPROVED,
          managerApprovedById: actor.employeeId,
          reviewComment: comment || null,
        },
      });
      revalidatePath("/attendance");
      return actionSuccess(undefined, "Manager approved; awaiting HR verification.");
    }

    if (actor.role === Role.SUPER_ADMIN) {
      const lock = await prisma.attendanceMonthLock.findUnique({
        where: {
          organizationId_year_month: {
            organizationId: reg.employee.organizationId,
            year: reg.attendanceDate.getUTCFullYear(),
            month: reg.attendanceDate.getUTCMonth() + 1,
          },
        },
      });
      if (lock?.isLocked) {
        return { success: false, error: "Cannot verify regularization: attendance month is locked." };
      }

      const shift = await prisma.workShift.findFirst({
        where: { organizationId: reg.employee.organizationId, isDefault: true },
      });
      const metrics = calculateLabourActAttendance(
        reg.attendanceDate,
        reg.requestedClockIn,
        reg.requestedClockOut,
        shift ?? NEPAL_DEFAULT_SHIFT
      );

      await prisma.$transaction(async (tx) => {
        await tx.attendanceRegularization.update({
          where: { id },
          data: {
            status: RegularizationStatus.HR_VERIFIED,
            hrVerifiedById: actor.employeeId,
            reviewComment: comment || null,
          },
        });

        await tx.attendanceLog.upsert({
          where: {
            employeeId_date: {
              employeeId: reg.employeeId,
              date: reg.attendanceDate,
            },
          },
          update: {
            clockIn: reg.requestedClockIn,
            clockOut: reg.requestedClockOut,
            breakMinutes: metrics.breakMinutes,
            totalMinutes: metrics.totalMinutes,
            lateMinutes: metrics.lateMinutes,
            earlyDepartureMinutes: metrics.earlyDepartureMinutes,
            overtimeMinutes: metrics.overtimeMinutes,
            status: metrics.status,
            workMode: reg.workMode,
            source: AttendanceSource.MANUAL,
            notes: `Regularized: ${reg.reason}`,
          },
          create: {
            employeeId: reg.employeeId,
            shiftId: shift?.id ?? null,
            date: reg.attendanceDate,
            clockIn: reg.requestedClockIn,
            clockOut: reg.requestedClockOut,
            breakMinutes: metrics.breakMinutes,
            totalMinutes: metrics.totalMinutes,
            lateMinutes: metrics.lateMinutes,
            earlyDepartureMinutes: metrics.earlyDepartureMinutes,
            overtimeMinutes: metrics.overtimeMinutes,
            status: metrics.status,
            workMode: reg.workMode,
            source: AttendanceSource.MANUAL,
            notes: `Regularized: ${reg.reason}`,
          },
        });
      });
    }

    revalidatePath("/attendance");
    return actionSuccess(undefined, "Regularization verified and applied to attendance log.");
  } catch (error) {
    return actionError(error);
  }
}

export async function toggleAttendanceMonthLockAction(
  year: number,
  month: number,
  lock: boolean
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.attendanceMonthLock.upsert({
      where: { organizationId_year_month: { organizationId: orgId, year, month } },
      update: {
        isLocked: lock,
        lockedById: lock ? actor.employeeId : null,
        lockedAt: lock ? new Date() : null,
      },
      create: {
        organizationId: orgId,
        year,
        month,
        isLocked: lock,
        lockedById: lock ? actor.employeeId : null,
        lockedAt: lock ? new Date() : null,
      },
    });

    revalidatePath("/attendance");
    revalidatePath("/payroll");
    return actionSuccess(undefined, lock ? "Attendance month locked." : "Attendance month unlocked.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createWorkShiftAction(
  input: z.infer<typeof shiftSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = shiftSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.workShift.create({
      data: {
        organizationId: orgId,
        name: data.name,
        code: data.code,
        startTime: data.startTime,
        endTime: data.endTime,
        breakMinutes: data.breakMinutes,
        normalDailyMinutes: data.normalDailyMinutes,
        maxDailyOvertimeMinutes: data.maxDailyOvertimeMinutes,
      },
    });

    revalidatePath("/attendance");
    revalidatePath("/organization");
    return actionSuccess(undefined, "Work shift created.");
  } catch (error) {
    return actionError(error);
  }
}
