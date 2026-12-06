"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { HrRequestStatus, HrRequestType, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

const noticeSchema = z.object({
  title: z.string().trim().min(3).max(120),
  content: z.string().trim().min(5).max(2000),
  category: z.string().trim().max(40).default("GENERAL"),
  isPinned: z.boolean().default(false),
});

const hrRequestSchema = z.object({
  type: z.nativeEnum(HrRequestType),
  subject: z.string().trim().min(3).max(120),
  details: z.string().trim().min(5).max(1000),
  requestedAmountMajor: z.coerce.number().min(0).optional(),
  installmentMonths: z.coerce.number().int().min(1).max(36).optional(),
});

export async function publishNoticeAction(
  input: z.infer<typeof noticeSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    if (!actor.employeeId) throw new ForbiddenError("Employee profile required.");
    const data = noticeSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.companyNotice.create({
      data: {
        organizationId: orgId,
        title: data.title,
        content: data.content,
        category: data.category,
        isPinned: data.isPinned,
        publishedById: actor.employeeId,
      },
    });

    revalidatePath("/ess");
    revalidatePath("/dashboard");
    return actionSuccess(undefined, "Notice published to company board.");
  } catch (error) {
    return actionError(error);
  }
}

export async function deleteNoticeAction(id: string): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    await prisma.companyNotice.delete({ where: { id } });
    revalidatePath("/ess");
    return actionSuccess(undefined, "Notice removed.");
  } catch (error) {
    return actionError(error);
  }
}

export async function submitHrRequestAction(
  input: z.infer<typeof hrRequestSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) throw new ForbiddenError("Employee profile required.");
    const data = hrRequestSchema.parse(input);

    await prisma.hrRequest.create({
      data: {
        employeeId: actor.employeeId,
        type: data.type,
        subject: data.subject,
        details: data.details,
        requestedAmountMinor:
          data.requestedAmountMajor !== undefined && data.requestedAmountMajor > 0
            ? Math.round(data.requestedAmountMajor * 100)
            : null,
        installmentMonths: data.installmentMonths ?? null,
        status: HrRequestStatus.PENDING,
      },
    });

    revalidatePath("/ess");
    return actionSuccess(undefined, "HR request submitted.");
  } catch (error) {
    return actionError(error);
  }
}

export async function reviewHrRequestAction(
  requestId: string,
  decision: "APPROVE" | "REJECT",
  comment?: string
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const req = await prisma.hrRequest.findUnique({
      where: { id: requestId },
      include: { employee: { select: { id: true, managerId: true } } },
    });

    if (!req) return { success: false, error: "Request not found." };

    if (actor.role === Role.MANAGER && req.employee.managerId !== actor.employeeId) {
      throw new ForbiddenError("You can only review requests from your direct reports.");
    }

    if (decision === "REJECT") {
      await prisma.hrRequest.update({
        where: { id: requestId },
        data: { status: HrRequestStatus.REJECTED, reviewComment: comment || null },
      });
    } else if (actor.role === Role.MANAGER) {
      await prisma.hrRequest.update({
        where: { id: requestId },
        data: {
          status: HrRequestStatus.MANAGER_APPROVED,
          managerApprovedById: actor.employeeId,
          reviewComment: comment || null,
        },
      });
    } else {
      await prisma.hrRequest.update({
        where: { id: requestId },
        data: {
          status: HrRequestStatus.HR_APPROVED,
          hrApprovedById: actor.employeeId,
          reviewComment: comment || null,
        },
      });
    }

    revalidatePath("/ess");
    return actionSuccess(undefined, "HR request updated.");
  } catch (error) {
    return actionError(error);
  }
}
