"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  EmploymentStatus,
  Role,
  SeparationStatus,
  SeparationType,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addUtcDays, parseIsoDateToUtc } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";

const submitSeparationSchema = z.object({
  employeeId: z.string().optional(),
  separationType: z.nativeEnum(SeparationType),
  requestedLastWorkingDate: z.string().min(1),
  reason: z.string().trim().min(5).max(1000),
  legalGroundsDocumentation: z.string().trim().max(1500).optional().or(z.literal("")),
  noticeServedDays: z.coerce.number().int().min(0).max(180).default(30),
});

const settlementSchema = z.object({
  separationId: z.string().min(1),
  handoverCompleted: z.boolean(),
  assetCleared: z.boolean(),
  outstandingLoanMajor: z.coerce.number().min(0).default(0),
  unusedLeaveDays: z.coerce.number().min(0).default(0),
  finalSalaryMajor: z.coerce.number().min(0).default(0),
  gratuitySsfReconcileMajor: z.coerce.number().min(0).default(0),
  noticeDeductionMajor: z.coerce.number().min(0).default(0),
  issueExperienceLetter: z.boolean().default(false),
  finalizeAndDeactivate: z.boolean().default(false),
});

/**
 * Nepal Labour Act 2074 Separation Compliance:
 * - Managers CANNOT automatically terminate employees without documented legal grounds,
 *   HR review, Management approval, clearance, and Section 148 15-day settlement tracking.
 */
export async function submitSeparationRequestAction(
  input: z.infer<typeof submitSeparationSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) throw new ForbiddenError("Employee profile required.");
    const data = submitSeparationSchema.parse(input);

    const targetEmployeeId = data.employeeId || actor.employeeId;

    // Employees can only submit their own voluntary resignation
    if (
      actor.role === Role.EMPLOYEE &&
      (targetEmployeeId !== actor.employeeId ||
        data.separationType !== SeparationType.VOLUNTARY_RESIGNATION)
    ) {
      throw new ForbiddenError("Employees may only submit their own voluntary resignation.");
    }

    // Legal compliance guard: Termination & Retrenchment require documented legal grounds
    if (
      (data.separationType === SeparationType.TERMINATION ||
        data.separationType === SeparationType.RETRENCHMENT) &&
      (!data.legalGroundsDocumentation || data.legalGroundsDocumentation.trim().length < 15)
    ) {
      return {
        success: false,
        error:
          "Labour Act Compliance: Termination or Retrenchment requires documented legal grounds and inquiry details (minimum 15 characters).",
      };
    }

    // Managers cannot directly initiate termination without HR Admin
    if (
      actor.role === Role.MANAGER &&
      data.separationType !== SeparationType.VOLUNTARY_RESIGNATION &&
      targetEmployeeId !== actor.employeeId
    ) {
      throw new ForbiddenError(
        "Managers cannot unilaterally terminate employees. Please escalate to HR Admin with documented grounds."
      );
    }

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: targetEmployeeId },
      include: {
        leaveBalances: {
          where: { year: new Date().getUTCFullYear() },
          include: { leaveType: true },
        },
      },
    });
    if (!emp) return { success: false, error: "Employee not found." };

    const lastWorkingDate = parseIsoDateToUtc(data.requestedLastWorkingDate);
    // Section 148 Labour Act: payable remuneration & benefits must be settled within 15 days
    const settlementDueDate = addUtcDays(lastWorkingDate, 15);
    const noticeShortfall = Math.max(0, emp.noticePeriodDays - data.noticeServedDays);

    const encashableUnusedDays = emp.leaveBalances
      .filter((b) => b.leaveType.allowEncashment || b.leaveType.code === "ANNUAL" || b.leaveType.code === "HOME")
      .reduce((sum, b) => sum + b.remaining, 0);

    const monthlyGross =
      emp.baseSalaryMinor >= 1_200_000
        ? Math.round(emp.baseSalaryMinor / 12)
        : emp.baseSalaryMinor;
    const dailyRate = Math.round(monthlyGross / 30);
    const unusedLeaveEncashmentMinor = Math.round(encashableUnusedDays * dailyRate);

    await prisma.separationRequest.create({
      data: {
        employeeId: emp.id,
        separationType: data.separationType,
        reason: data.reason,
        legalGroundsDocumentation: data.legalGroundsDocumentation || null,
        initiatedById: actor.employeeId,
        requestedLastWorkingDate: lastWorkingDate,
        approvedLastWorkingDate: lastWorkingDate,
        requiredNoticeDays: emp.noticePeriodDays,
        noticeServedDays: data.noticeServedDays,
        noticeShortfallDays: noticeShortfall,
        unusedLeaveDays: encashableUnusedDays,
        unusedLeaveEncashmentMinor,
        finalSalaryMinor: monthlyGross,
        netSettlementMinor: unusedLeaveEncashmentMinor + monthlyGross,
        settlementDueDate,
        status: SeparationStatus.SUBMITTED,
      },
    });

    revalidatePath("/separations");
    return actionSuccess(
      undefined,
      "Separation request logged. Settlement due within 15 days of exit per Section 148."
    );
  } catch (error) {
    return actionError(error);
  }
}

export async function advanceSeparationStageAction(
  separationId: string,
  nextStatus: SeparationStatus,
  comment?: string
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const sep = await prisma.separationRequest.findUnique({
      where: { id: separationId },
      include: { employee: { select: { managerId: true } } },
    });

    if (!sep) return { success: false, error: "Separation record not found." };

    if (actor.role === Role.MANAGER) {
      if (sep.employee.managerId !== actor.employeeId) {
        throw new ForbiddenError("Not authorized for this employee.");
      }
      if (nextStatus !== SeparationStatus.DEPT_REVIEW && nextStatus !== SeparationStatus.HR_REVIEW) {
        throw new ForbiddenError(
          "Managers can only complete Department Review; HR & Management approval is required to proceed."
        );
      }
    }

    // Cannot mark SETTLED directly without clearance + HR Admin
    if (nextStatus === SeparationStatus.SETTLED) {
      throw new ForbiddenError("Use Final Settlement & Clearance action to settle and deactivate.");
    }

    await prisma.separationRequest.update({
      where: { id: separationId },
      data: {
        status: nextStatus,
        deptReviewedById:
          nextStatus === SeparationStatus.HR_REVIEW ? actor.employeeId : sep.deptReviewedById,
        hrReviewedById:
          nextStatus === SeparationStatus.MANAGEMENT_APPROVED ? actor.employeeId : sep.hrReviewedById,
        managementApprovedById:
          nextStatus === SeparationStatus.CLEARANCE_IN_PROGRESS
            ? actor.employeeId
            : sep.managementApprovedById,
        reviewComment: comment || sep.reviewComment,
      },
    });

    revalidatePath("/separations");
    return actionSuccess(undefined, `Separation moved to ${nextStatus.replaceAll("_", " ")}.`);
  } catch (error) {
    return actionError(error);
  }
}

export async function updateSeparationClearanceAndSettlementAction(
  input: z.infer<typeof settlementSchema>
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const data = settlementSchema.parse(input);

    const sep = await prisma.separationRequest.findUnique({
      where: { id: data.separationId },
      include: { employee: true },
    });
    if (!sep) return { success: false, error: "Separation record not found." };

    const outstandingLoanMinor = Math.round(data.outstandingLoanMajor * 100);
    const finalSalaryMinor = Math.round(data.finalSalaryMajor * 100);
    const gratuitySsfReconcileMinor = Math.round(data.gratuitySsfReconcileMajor * 100);
    const noticeDeductionMinor = Math.round(data.noticeDeductionMajor * 100);

    const monthlyGross =
      sep.employee.baseSalaryMinor >= 1_200_000
        ? Math.round(sep.employee.baseSalaryMinor / 12)
        : sep.employee.baseSalaryMinor;
    const dailyRate = Math.round(monthlyGross / 30);
    const unusedLeaveEncashmentMinor = Math.round(data.unusedLeaveDays * dailyRate);

    const netSettlementMinor =
      finalSalaryMinor +
      unusedLeaveEncashmentMinor +
      gratuitySsfReconcileMinor -
      outstandingLoanMinor -
      noticeDeductionMinor;

    if (data.finalizeAndDeactivate && (!data.handoverCompleted || !data.assetCleared)) {
      return {
        success: false,
        error: "Handover and Asset Clearance must both be completed before final settlement.",
      };
    }

    await prisma.$transaction(async (tx) => {
      await tx.separationRequest.update({
        where: { id: sep.id },
        data: {
          handoverCompleted: data.handoverCompleted,
          assetCleared: data.assetCleared,
          outstandingLoanMinor,
          unusedLeaveDays: data.unusedLeaveDays,
          unusedLeaveEncashmentMinor,
          finalSalaryMinor,
          gratuitySsfReconcileMinor,
          noticeDeductionMinor,
          netSettlementMinor,
          experienceLetterIssued: data.issueExperienceLetter || data.finalizeAndDeactivate,
          status: data.finalizeAndDeactivate
            ? SeparationStatus.SETTLED
            : SeparationStatus.CLEARANCE_IN_PROGRESS,
          settledAt: data.finalizeAndDeactivate ? new Date() : null,
        },
      });

      // Only deactivate employee after formal settlement & clearance
      if (data.finalizeAndDeactivate) {
        await tx.employeeProfile.update({
          where: { id: sep.employeeId },
          data: { status: EmploymentStatus.TERMINATED },
        });
        await tx.user.update({
          where: { id: sep.employee.userId },
          data: { isActive: false },
        });
      }
    });

    revalidatePath("/separations");
    revalidatePath("/employees");
    revalidatePath("/dashboard");
    return actionSuccess(
      undefined,
      data.finalizeAndDeactivate
        ? "Final settlement completed, experience letter issued, and employee deactivated."
        : "Clearance and settlement figures saved."
    );
  } catch (error) {
    return actionError(error);
  }
}
