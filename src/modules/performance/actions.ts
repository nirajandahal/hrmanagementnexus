"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AppraisalStage, GoalStatus, PerformanceCycleStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseIsoDateToUtc } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

const cycleSchema = z.object({
  title: z.string().trim().min(3).max(120),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
});

const goalSchema = z.object({
  cycleId: z.string().min(1),
  employeeId: z.string().min(1),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(400).optional().or(z.literal("")),
  weightagePercent: z.coerce.number().int().min(1).max(100),
  targetMetric: z.string().trim().max(120).optional().or(z.literal("")),
});

const appraisalUpdateSchema = z.object({
  cycleId: z.string().min(1),
  employeeId: z.string().min(1),
  actionType: z.enum([
    "SELF_EVALUATION",
    "MANAGER_REVIEW",
    "DEPT_HEAD_REVIEW",
    "HR_REVIEW",
    "MANAGEMENT_APPROVAL",
  ]),
  rating: z.coerce.number().min(1).max(5).optional(),
  comments: z.string().trim().max(800).optional().or(z.literal("")),
  recommendedIncrementPercent: z.coerce.number().min(0).max(100).optional(),
  recommendedPromotionTitle: z.string().trim().max(100).optional().or(z.literal("")),
  trainingRecommendations: z.string().trim().max(400).optional().or(z.literal("")),
});

export async function createPerformanceCycleAction(
  input: z.infer<typeof cycleSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = cycleSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    const cycle = await prisma.performanceCycle.create({
      data: {
        organizationId: orgId,
        title: data.title,
        startDate: parseIsoDateToUtc(data.startDate),
        endDate: parseIsoDateToUtc(data.endDate),
        status: PerformanceCycleStatus.ACTIVE,
      },
    });

    // Initialize appraisals for active staff
    const staff = await prisma.employeeProfile.findMany({
      where: { organizationId: orgId, status: { not: "TERMINATED" } },
      select: { id: true },
    });

    if (staff.length > 0) {
      await prisma.performanceAppraisal.createMany({
        data: staff.map((emp) => ({
          cycleId: cycle.id,
          employeeId: emp.id,
          stage: AppraisalStage.SELF_EVALUATION,
        })),
        skipDuplicates: true,
      });
    }

    revalidatePath("/performance");
    return actionSuccess(undefined, "Performance cycle launched.");
  } catch (error) {
    return actionError(error);
  }
}

export async function assignGoalKpiAction(
  input: z.infer<typeof goalSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const data = goalSchema.parse(input);

    if (actor.role === Role.MANAGER) {
      const emp = await prisma.employeeProfile.findUnique({
        where: { id: data.employeeId },
        select: { managerId: true },
      });
      if (emp?.managerId !== actor.employeeId && data.employeeId !== actor.employeeId) {
        throw new ForbiddenError("You can only assign KPIs to your direct reports.");
      }
    }

    await prisma.employeeGoalKpi.create({
      data: {
        cycleId: data.cycleId,
        employeeId: data.employeeId,
        title: data.title,
        description: data.description || null,
        weightagePercent: data.weightagePercent,
        targetMetric: data.targetMetric || null,
        status: GoalStatus.ON_TRACK,
      },
    });

    revalidatePath("/performance");
    return actionSuccess(undefined, "KPI assigned.");
  } catch (error) {
    return actionError(error);
  }
}

export async function scoreGoalKpiAction(
  goalId: string,
  score: number,
  status: GoalStatus
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    const goal = await prisma.employeeGoalKpi.findUnique({
      where: { id: goalId },
      include: { employee: { select: { id: true, managerId: true } } },
    });
    if (!goal) return { success: false, error: "KPI not found." };

    const isSelf = actor.employeeId === goal.employeeId;
    const isManagerOrAdmin =
      actor.role === Role.SUPER_ADMIN ||
      (actor.role === Role.MANAGER && goal.employee.managerId === actor.employeeId);

    if (!isSelf && !isManagerOrAdmin) {
      throw new ForbiddenError("Not authorized to update this KPI.");
    }

    await prisma.employeeGoalKpi.update({
      where: { id: goalId },
      data: {
        selfScore: isSelf ? score : undefined,
        managerScore: isManagerOrAdmin ? score : undefined,
        status,
      },
    });

    revalidatePath("/performance");
    return actionSuccess(undefined, "KPI score saved.");
  } catch (error) {
    return actionError(error);
  }
}

export async function submitAppraisalStepAction(
  input: z.infer<typeof appraisalUpdateSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    const data = appraisalUpdateSchema.parse(input);

    const emp = await prisma.employeeProfile.findUnique({
      where: { id: data.employeeId },
      select: { id: true, managerId: true },
    });
    if (!emp) return { success: false, error: "Employee not found." };

    if (data.actionType === "SELF_EVALUATION") {
      if (actor.employeeId !== emp.id) {
        throw new ForbiddenError("Only the employee can submit their self-evaluation.");
      }
      await prisma.performanceAppraisal.upsert({
        where: { cycleId_employeeId: { cycleId: data.cycleId, employeeId: data.employeeId } },
        update: {
          selfRating: data.rating ?? 4,
          selfComments: data.comments || null,
          stage: AppraisalStage.MANAGER_REVIEW,
        },
        create: {
          cycleId: data.cycleId,
          employeeId: data.employeeId,
          selfRating: data.rating ?? 4,
          selfComments: data.comments || null,
          stage: AppraisalStage.MANAGER_REVIEW,
        },
      });
    } else if (data.actionType === "MANAGER_REVIEW") {
      if (actor.role !== Role.SUPER_ADMIN && emp.managerId !== actor.employeeId) {
        throw new ForbiddenError("Only the reporting manager or HR can submit manager review.");
      }
      await prisma.performanceAppraisal.upsert({
        where: { cycleId_employeeId: { cycleId: data.cycleId, employeeId: data.employeeId } },
        update: {
          managerRating: data.rating ?? 4,
          managerComments: data.comments || null,
          recommendedIncrementPercent: data.recommendedIncrementPercent ?? undefined,
          recommendedPromotionTitle: data.recommendedPromotionTitle || undefined,
          trainingRecommendations: data.trainingRecommendations || undefined,
          stage: AppraisalStage.HR_REVIEW,
        },
        create: {
          cycleId: data.cycleId,
          employeeId: data.employeeId,
          managerRating: data.rating ?? 4,
          managerComments: data.comments || null,
          stage: AppraisalStage.HR_REVIEW,
        },
      });
    } else if (
      data.actionType === "HR_REVIEW" ||
      data.actionType === "DEPT_HEAD_REVIEW" ||
      data.actionType === "MANAGEMENT_APPROVAL"
    ) {
      if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.MANAGER) {
        throw new ForbiddenError("Insufficient permissions for appraisal approval.");
      }
      const existing = await prisma.performanceAppraisal.findUnique({
        where: { cycleId_employeeId: { cycleId: data.cycleId, employeeId: data.employeeId } },
      });
      await prisma.performanceAppraisal.update({
        where: { cycleId_employeeId: { cycleId: data.cycleId, employeeId: data.employeeId } },
        data: {
          hrComments: data.comments || existing?.hrComments,
          finalRating: data.rating ?? existing?.managerRating ?? existing?.selfRating ?? 4,
          recommendedIncrementPercent:
            data.recommendedIncrementPercent ?? existing?.recommendedIncrementPercent,
          recommendedPromotionTitle:
            data.recommendedPromotionTitle || existing?.recommendedPromotionTitle,
          trainingRecommendations:
            data.trainingRecommendations || existing?.trainingRecommendations,
          managementApprovedById:
            data.actionType === "MANAGEMENT_APPROVAL" ? actor.employeeId : undefined,
          stage:
            data.actionType === "MANAGEMENT_APPROVAL"
              ? AppraisalStage.COMPLETED
              : AppraisalStage.MANAGEMENT_APPROVED,
        },
      });
    }

    revalidatePath("/performance");
    revalidatePath("/ess");
    return actionSuccess(undefined, "Performance appraisal updated.");
  } catch (error) {
    return actionError(error);
  }
}
