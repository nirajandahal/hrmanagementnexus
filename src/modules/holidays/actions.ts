"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { EmploymentStatus, Gender, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseIsoDateToUtc } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { requireAuth } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

const createHolidaySchema = z.object({
  name: z.string().trim().min(2, "Holiday name is required").max(100),
  date: z.string().min(1, "Holiday date is required"),
  description: z.string().trim().max(240).optional().or(z.literal("")),
  isRecurring: z.boolean().default(false),
});

const createLeaveTypeSchema = z.object({
  name: z.string().trim().min(2, "Leave type name is required").max(60),
  code: z.string().trim().min(2, "Code is required").max(16).toUpperCase(),
  description: z.string().trim().max(240).optional().or(z.literal("")),
  defaultAnnualQuota: z.coerce.number().min(0).max(365),
  isPaid: z.boolean().default(true),
  requiresDocument: z.boolean().default(false),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#2563eb"),
  maxAccumulationDays: z.coerce.number().min(0).max(365).optional(),
  allowHalfDay: z.boolean().default(true),
  allowCarryForward: z.boolean().default(false),
  allowEncashment: z.boolean().default(false),
  requiresHrApproval: z.boolean().default(false),
  paidDaysCap: z.coerce.number().int().min(0).max(365).optional(),
  genderRestriction: z.nativeEnum(Gender).optional(),
});

const updateLeaveTypeQuotaSchema = z.object({
  id: z.string().min(1),
  defaultAnnualQuota: z.coerce.number().min(0).max(365),
  isActive: z.boolean(),
});

export async function createPublicHolidayAction(
  input: z.infer<typeof createHolidaySchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = createHolidaySchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);
    const date = parseIsoDateToUtc(data.date);
    const year = date.getUTCFullYear();

    await prisma.publicHoliday.create({
      data: {
        organizationId: orgId,
        name: data.name,
        date,
        year,
        description: data.description || null,
        isRecurring: data.isRecurring,
      },
    });

    revalidatePath("/policies");
    revalidatePath("/leaves");
    return actionSuccess(undefined, "Public holiday added.");
  } catch (error) {
    return actionError(error);
  }
}

export async function deletePublicHolidayAction(id: string): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    await prisma.publicHoliday.delete({ where: { id } });
    revalidatePath("/policies");
    revalidatePath("/leaves");
    return actionSuccess(undefined, "Public holiday deleted.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createLeaveTypeAction(
  input: z.infer<typeof createLeaveTypeSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = createLeaveTypeSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);
    const currentYear = new Date().getUTCFullYear();

    await prisma.$transaction(async (tx) => {
      const leaveType = await tx.leaveType.create({
        data: {
          organizationId: orgId,
          name: data.name,
          code: data.code,
          description: data.description || null,
          defaultAnnualQuota: data.defaultAnnualQuota,
          isPaid: data.isPaid,
          requiresDocument: data.requiresDocument,
          color: data.color,
          maxAccumulationDays: data.maxAccumulationDays ?? null,
          allowHalfDay: data.allowHalfDay,
          allowCarryForward: data.allowCarryForward,
          allowEncashment: data.allowEncashment,
          requiresHrApproval: data.requiresHrApproval,
          paidDaysCap: data.paidDaysCap ?? null,
          genderRestriction: data.genderRestriction ?? null,
        },
      });

      const activeEmployees = await tx.employeeProfile.findMany({
        where: {
          organizationId: orgId,
          status: { not: EmploymentStatus.TERMINATED },
        },
        select: { id: true },
      });

      if (activeEmployees.length > 0) {
        await tx.leaveBalance.createMany({
          data: activeEmployees.map((emp) => ({
            employeeId: emp.id,
            leaveTypeId: leaveType.id,
            year: currentYear,
            allocated: data.defaultAnnualQuota,
            used: 0,
            remaining: data.defaultAnnualQuota,
          })),
          skipDuplicates: true,
        });
      }
    });

    revalidatePath("/policies");
    revalidatePath("/leaves");
    return actionSuccess(undefined, "Leave policy created and allocated to active staff.");
  } catch (error) {
    return actionError(error);
  }
}

export async function updateLeaveTypePolicyAction(
  input: z.infer<typeof updateLeaveTypeQuotaSchema>
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const data = updateLeaveTypeQuotaSchema.parse(input);

    await prisma.leaveType.update({
      where: { id: data.id },
      data: {
        defaultAnnualQuota: data.defaultAnnualQuota,
        isActive: data.isActive,
      },
    });

    revalidatePath("/policies");
    revalidatePath("/leaves");
    return actionSuccess(undefined, "Leave policy updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function runLeaveCarryForwardAction(): Promise<ActionResult<{ processed: number }>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const orgId = await resolveActiveOrganizationId(actor);
    const currentYear = new Date().getUTCFullYear();
    const prevYear = currentYear - 1;

    const [leaveTypes, prevBalances] = await Promise.all([
      prisma.leaveType.findMany({
        where: { organizationId: orgId, isActive: true },
      }),
      prisma.leaveBalance.findMany({
        where: {
          year: prevYear,
          employee: { organizationId: orgId, status: { not: EmploymentStatus.TERMINATED } },
        },
      }),
    ]);

    const ltMap = new Map(leaveTypes.map((lt) => [lt.id, lt]));
    let processed = 0;

    for (const prev of prevBalances) {
      const lt = ltMap.get(prev.leaveTypeId);
      if (!lt || !lt.allowCarryForward || prev.remaining <= 0) continue;

      const cap = lt.maxAccumulationDays ?? prev.remaining + lt.defaultAnnualQuota;
      const carry = Math.min(prev.remaining, Math.max(0, cap - lt.defaultAnnualQuota));

      await prisma.leaveBalance.upsert({
        where: {
          employeeId_leaveTypeId_year: {
            employeeId: prev.employeeId,
            leaveTypeId: lt.id,
            year: currentYear,
          },
        },
        update: {
          carriedForward: carry,
          remaining: Math.min(cap, lt.defaultAnnualQuota + carry),
        },
        create: {
          employeeId: prev.employeeId,
          leaveTypeId: lt.id,
          year: currentYear,
          allocated: lt.defaultAnnualQuota,
          carriedForward: carry,
          used: 0,
          remaining: Math.min(cap, lt.defaultAnnualQuota + carry),
        },
      });
      processed += 1;
    }

    revalidatePath("/policies");
    revalidatePath("/leaves");
    return actionSuccess({ processed }, `Carry-forward processed for ${processed} balance record(s).`);
  } catch (error) {
    return actionError(error);
  }
}
