"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AttendanceStatus, LeaveRequestStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addUtcDays, parseIsoDateToUtc, toUtcDateOnly } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { ForbiddenError, canManageLeaveRequest, requireAuth } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";
import { calculateBusinessDays } from "./business-days";
import {
  leaveEncashmentSchema,
  reviewLeaveRequestSchema,
  submitLeaveRequestSchema,
  ReviewLeaveRequestInput,
  SubmitLeaveRequestInput,
} from "./schemas";

export async function previewBusinessDaysAction(
  startDateStr: string,
  endDateStr: string,
  isHalfDay = false
) {
  try {
    const actor = await requireAuth();
    const orgId = await resolveActiveOrganizationId(actor);
    const start = parseIsoDateToUtc(startDateStr);
    const end = parseIsoDateToUtc(endDateStr);
    if (end < start) {
      return actionSuccess({
        totalCalendarDays: 0,
        weekendDays: 0,
        holidayDates: [] as string[],
        businessDays: 0,
      });
    }

    const [org, holidays] = await Promise.all([
      prisma.organization.findUnique({ where: { id: orgId }, select: { weeklyHolidayDay: true } }),
      prisma.publicHoliday.findMany({
        where: { organizationId: orgId, date: { gte: start, lte: end } },
        select: { date: true },
      }),
    ]);

    const weeklyHolidayDays = org ? [org.weeklyHolidayDay] : [6];
    const breakdown = calculateBusinessDays(
      start,
      end,
      holidays.map((h) => h.date),
      { weeklyHolidayDays, isHalfDay }
    );

    return actionSuccess(breakdown);
  } catch (error) {
    return actionError(error);
  }
}

export async function submitLeaveRequestAction(
  input: SubmitLeaveRequestInput
): Promise<ActionResult<{ id: string; businessDays: number }>> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) {
      throw new ForbiddenError("Only users with an active employee profile can request leave.");
    }

    const data = submitLeaveRequestSchema.parse(input);
    const startDate = parseIsoDateToUtc(data.startDate);
    const endDate = data.isHalfDay ? startDate : parseIsoDateToUtc(data.endDate);

    if (endDate < startDate) {
      return { success: false, error: "End date must be on or after the start date." };
    }

    if (startDate.getUTCFullYear() !== endDate.getUTCFullYear()) {
      return {
        success: false,
        error: "Leave requests cannot span across calendar years. Please submit separate requests per year.",
      };
    }

    const emp = await prisma.employeeProfile.findUniqueOrThrow({
      where: { id: actor.employeeId },
      select: { organizationId: true, gender: true },
    });
    const org = await prisma.organization.findUnique({
      where: { id: emp.organizationId },
      select: { weeklyHolidayDay: true },
    });

    const year = startDate.getUTCFullYear();

    const [leaveType, holidays, balance, overlapping] = await Promise.all([
      prisma.leaveType.findUnique({ where: { id: data.leaveTypeId } }),
      prisma.publicHoliday.findMany({
        where: { organizationId: emp.organizationId, date: { gte: startDate, lte: endDate } },
        select: { date: true },
      }),
      prisma.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: actor.employeeId,
            leaveTypeId: data.leaveTypeId,
            year,
          },
        },
      }),
      prisma.leaveRequest.findFirst({
        where: {
          employeeId: actor.employeeId,
          status: {
            in: [
              LeaveRequestStatus.PENDING,
              LeaveRequestStatus.MANAGER_APPROVED,
              LeaveRequestStatus.APPROVED,
            ],
          },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
      }),
    ]);

    if (!leaveType || !leaveType.isActive) {
      return { success: false, error: "Selected leave type is unavailable." };
    }

    if (leaveType.genderRestriction && emp.gender && leaveType.genderRestriction !== emp.gender) {
      return {
        success: false,
        error: `${leaveType.name} is configured exclusively for ${leaveType.genderRestriction} employees.`,
      };
    }

    if (data.isHalfDay && !leaveType.allowHalfDay) {
      return { success: false, error: `${leaveType.name} does not permit half-day applications.` };
    }

    if (overlapping) {
      return {
        success: false,
        error: "You already have a pending or approved leave request overlapping these dates.",
      };
    }

    const breakdown = calculateBusinessDays(
      startDate,
      endDate,
      holidays.map((h) => h.date),
      {
        weeklyHolidayDays: org ? [org.weeklyHolidayDay] : [6],
        isHalfDay: data.isHalfDay,
      }
    );

    if (breakdown.businessDays <= 0) {
      return {
        success: false,
        error: "Selected date range contains 0 working days (only weekly/public holidays).",
      };
    }

    let effectiveBalance = balance;
    if (!effectiveBalance) {
      effectiveBalance = await prisma.leaveBalance.create({
        data: {
          employeeId: actor.employeeId,
          leaveTypeId: leaveType.id,
          year,
          allocated: leaveType.defaultAnnualQuota,
          used: 0,
          remaining: leaveType.defaultAnnualQuota,
        },
      });
    }

    if (breakdown.businessDays > effectiveBalance.remaining) {
      return {
        success: false,
        error: `Insufficient ${leaveType.name} balance. Requested ${breakdown.businessDays} day(s), but only ${effectiveBalance.remaining} day(s) remaining.`,
      };
    }

    const created = await prisma.leaveRequest.create({
      data: {
        employeeId: actor.employeeId,
        leaveTypeId: leaveType.id,
        startDate,
        endDate,
        businessDays: breakdown.businessDays,
        isHalfDay: data.isHalfDay,
        halfDaySession: data.isHalfDay ? data.halfDaySession ?? "FIRST_HALF" : null,
        isEmergency: data.isEmergency,
        reason: data.reason,
        status: LeaveRequestStatus.PENDING,
      },
    });

    revalidatePath("/leaves");
    revalidatePath("/dashboard");
    return actionSuccess(
      { id: created.id, businessDays: created.businessDays },
      `Leave request submitted for ${created.businessDays} working day(s).`
    );
  } catch (error) {
    return actionError(error);
  }
}

export async function reviewLeaveRequestAction(
  input: ReviewLeaveRequestInput
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const data = reviewLeaveRequestSchema.parse(input);

    const requestRecord = await prisma.leaveRequest.findUnique({
      where: { id: data.leaveRequestId },
      include: {
        employee: { select: { id: true, managerId: true, organizationId: true } },
        leaveType: { select: { name: true, requiresHrApproval: true } },
      },
    });

    if (!requestRecord) {
      return { success: false, error: "Leave request not found." };
    }

    if (!canManageLeaveRequest(actor, requestRecord.employee)) {
      throw new ForbiddenError("You can only review leave requests for your direct reports.");
    }

    if (
      requestRecord.status !== LeaveRequestStatus.PENDING &&
      requestRecord.status !== LeaveRequestStatus.MANAGER_APPROVED
    ) {
      return { success: false, error: "This leave request has already been processed." };
    }

    const year = requestRecord.startDate.getUTCFullYear();

    await prisma.$transaction(async (tx) => {
      const freshReq = await tx.leaveRequest.findUniqueOrThrow({
        where: { id: requestRecord.id },
      });

      if (data.decision === "REJECTED") {
        await tx.leaveRequest.update({
          where: { id: freshReq.id },
          data: {
            status: LeaveRequestStatus.REJECTED,
            reviewedById: actor.employeeId,
            reviewComment: data.reviewComment || null,
            reviewedAt: new Date(),
          },
        });
        return;
      }

      // Optional 2-step hierarchy: if policy requires HR approval and actor is MANAGER
      if (
        requestRecord.leaveType.requiresHrApproval &&
        actor.role === Role.MANAGER &&
        freshReq.status === LeaveRequestStatus.PENDING
      ) {
        await tx.leaveRequest.update({
          where: { id: freshReq.id },
          data: {
            status: LeaveRequestStatus.MANAGER_APPROVED,
            managerApprovedById: actor.employeeId,
            managerApprovedAt: new Date(),
            reviewComment: data.reviewComment || null,
          },
        });
        return;
      }

      const balance = await tx.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: requestRecord.employeeId,
            leaveTypeId: requestRecord.leaveTypeId,
            year,
          },
        },
      });

      if (!balance || balance.remaining < requestRecord.businessDays) {
        throw new Error(
          `Insufficient leave balance (${balance?.remaining ?? 0} remaining vs ${requestRecord.businessDays} requested).`
        );
      }

      await tx.leaveBalance.update({
        where: { id: balance.id },
        data: {
          remaining: { decrement: requestRecord.businessDays },
          used: { increment: requestRecord.businessDays },
        },
      });

      const [org, holidays] = await Promise.all([
        tx.organization.findUnique({
          where: { id: requestRecord.employee.organizationId },
          select: { weeklyHolidayDay: true },
        }),
        tx.publicHoliday.findMany({
          where: {
            organizationId: requestRecord.employee.organizationId,
            date: { gte: requestRecord.startDate, lte: requestRecord.endDate },
          },
          select: { date: true },
        }),
      ]);

      const holidayTimes = new Set(holidays.map((h) => toUtcDateOnly(h.date).getTime()));
      const weeklyHoliday = org?.weeklyHolidayDay ?? 6;

      let cursor = toUtcDateOnly(requestRecord.startDate);
      const end = toUtcDateOnly(requestRecord.endDate);
      while (cursor <= end) {
        const dow = cursor.getUTCDay();
        if (dow !== weeklyHoliday && !holidayTimes.has(cursor.getTime())) {
          await tx.attendanceLog.upsert({
            where: {
              employeeId_date: {
                employeeId: requestRecord.employeeId,
                date: cursor,
              },
            },
            update: {
              status: freshReq.isHalfDay ? AttendanceStatus.HALF_DAY : AttendanceStatus.ON_LEAVE,
              notes: `Approved ${requestRecord.leaveType.name}${freshReq.isHalfDay ? " (Half Day)" : ""}`,
            },
            create: {
              employeeId: requestRecord.employeeId,
              date: cursor,
              totalMinutes: 0,
              status: freshReq.isHalfDay ? AttendanceStatus.HALF_DAY : AttendanceStatus.ON_LEAVE,
              notes: `Approved ${requestRecord.leaveType.name}${freshReq.isHalfDay ? " (Half Day)" : ""}`,
            },
          });
        }
        cursor = addUtcDays(cursor, 1);
      }

      await tx.leaveRequest.update({
        where: { id: requestRecord.id },
        data: {
          status: LeaveRequestStatus.APPROVED,
          reviewedById: actor.employeeId,
          reviewComment: data.reviewComment || null,
          reviewedAt: new Date(),
        },
      });
    });

    revalidatePath("/leaves");
    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return actionSuccess(
      undefined,
      data.decision === "APPROVED" ? "Leave request processed." : "Leave request rejected."
    );
  } catch (error) {
    return actionError(error);
  }
}

export async function cancelLeaveRequestAction(leaveRequestId: string): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    const requestRecord = await prisma.leaveRequest.findUnique({
      where: { id: leaveRequestId },
    });

    if (!requestRecord) {
      return { success: false, error: "Leave request not found." };
    }

    if (requestRecord.employeeId !== actor.employeeId && actor.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenError("You can only cancel your own leave requests.");
    }

    if (requestRecord.status !== LeaveRequestStatus.PENDING) {
      return { success: false, error: "Only pending leave requests can be cancelled." };
    }

    await prisma.leaveRequest.update({
      where: { id: leaveRequestId },
      data: { status: LeaveRequestStatus.CANCELLED },
    });

    revalidatePath("/leaves");
    revalidatePath("/dashboard");
    return actionSuccess(undefined, "Leave request cancelled.");
  } catch (error) {
    return actionError(error);
  }
}

export async function submitLeaveEncashmentAction(
  input: z.infer<typeof leaveEncashmentSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) throw new ForbiddenError("Employee profile required.");
    const data = leaveEncashmentSchema.parse(input);
    const year = new Date().getUTCFullYear();

    const [lt, bal, emp] = await Promise.all([
      prisma.leaveType.findUnique({ where: { id: data.leaveTypeId } }),
      prisma.leaveBalance.findUnique({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: actor.employeeId,
            leaveTypeId: data.leaveTypeId,
            year,
          },
        },
      }),
      prisma.employeeProfile.findUniqueOrThrow({
        where: { id: actor.employeeId },
        select: { baseSalaryMinor: true },
      }),
    ]);

    if (!lt || !lt.allowEncashment) {
      return { success: false, error: "Selected leave type is not eligible for encashment." };
    }
    if (!bal || bal.remaining < data.daysEncashed) {
      return { success: false, error: "Insufficient leave balance for encashment." };
    }

    const monthlyGross =
      emp.baseSalaryMinor >= 1_200_000
        ? Math.round(emp.baseSalaryMinor / 12)
        : emp.baseSalaryMinor;
    const dailyRate = Math.round(monthlyGross / 30);
    const amountMinor = Math.round(data.daysEncashed * dailyRate);

    await prisma.leaveEncashmentRequest.create({
      data: {
        employeeId: actor.employeeId,
        leaveTypeId: data.leaveTypeId,
        year,
        daysEncashed: data.daysEncashed,
        amountMinor,
        status: LeaveRequestStatus.PENDING,
      },
    });

    revalidatePath("/leaves");
    return actionSuccess(undefined, "Leave encashment request submitted.");
  } catch (error) {
    return actionError(error);
  }
}

export async function reviewLeaveEncashmentAction(
  id: string,
  decision: "APPROVED" | "REJECTED"
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const req = await prisma.leaveEncashmentRequest.findUnique({ where: { id } });
    if (!req || req.status !== LeaveRequestStatus.PENDING) {
      return { success: false, error: "Encashment request not found or already processed." };
    }

    await prisma.$transaction(async (tx) => {
      if (decision === "APPROVED") {
        await tx.leaveBalance.update({
          where: {
            employeeId_leaveTypeId_year: {
              employeeId: req.employeeId,
              leaveTypeId: req.leaveTypeId,
              year: req.year,
            },
          },
          data: {
            remaining: { decrement: req.daysEncashed },
            encashed: { increment: req.daysEncashed },
          },
        });
      }

      await tx.leaveEncashmentRequest.update({
        where: { id },
        data: { status: decision, approvedById: actor.employeeId },
      });
    });

    revalidatePath("/leaves");
    return actionSuccess(undefined, `Encashment ${decision.toLowerCase()}.`);
  } catch (error) {
    return actionError(error);
  }
}
