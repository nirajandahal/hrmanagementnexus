"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CalculationMethod, Role, SalaryComponentType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { requireAuth } from "@/modules/auth/rbac";
import { ACTIVE_ORG_COOKIE, resolveActiveOrganizationId } from "@/lib/company-context";

const createCompanySchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase letters, numbers, and hyphens"),
  panVatNumber: z.string().trim().max(40).optional().or(z.literal("")),
  ssfEmployerNumber: z.string().trim().max(40).optional().or(z.literal("")),
  registrationNumber: z.string().trim().max(40).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  currency: z.string().trim().length(3).default("NPR"),
  weeklyHolidayDay: z.coerce.number().int().min(0).max(6).default(6),
});

const updateCompanyConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  panVatNumber: z.string().trim().max(40).optional().or(z.literal("")),
  ssfEmployerNumber: z.string().trim().max(40).optional().or(z.literal("")),
  registrationNumber: z.string().trim().max(40).optional().or(z.literal("")),
  address: z.string().trim().max(200).optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  email: z.string().trim().email().optional().or(z.literal("")),
  currency: z.string().trim().length(3).default("NPR"),
  weeklyHolidayDay: z.coerce.number().int().min(0).max(6).default(6),
  employeeSsfPercent: z.coerce.number().min(0).max(50),
  employerSsfPercent: z.coerce.number().min(0).max(50),
});

const createBranchSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  city: z.string().trim().max(60).optional().or(z.literal("")),
  address: z.string().trim().max(180).optional().or(z.literal("")),
  isHeadOffice: z.boolean().default(false),
});

const createDesignationSchema = z.object({
  title: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  level: z.coerce.number().int().min(1).max(20).default(1),
  description: z.string().trim().max(200).optional().or(z.literal("")),
});

export async function switchActiveOrganizationAction(
  organizationId: string
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const org = await prisma.organization.findUnique({ where: { id: organizationId } });
    if (!org) {
      return { success: false, error: "Selected company not found." };
    }

    cookies().set(ACTIVE_ORG_COOKIE, organizationId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    revalidatePath("/");
    return actionSuccess(undefined, `Switched active company to ${org.name}.`);
  } catch (error) {
    return actionError(error);
  }
}

export async function createSubsidiaryCompanyAction(
  input: z.infer<typeof createCompanySchema>
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const data = createCompanySchema.parse(input);

    let group = await prisma.organizationGroup.findFirst();
    if (!group) {
      group = await prisma.organizationGroup.create({
        data: {
          name: "Himalayan Business Group",
          code: "HBG",
          description: "Parent holding organization for subsidiary companies.",
        },
      });
    }

    const company = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          groupId: group.id,
          name: data.name,
          slug: data.slug,
          panVatNumber: data.panVatNumber || null,
          ssfEmployerNumber: data.ssfEmployerNumber || null,
          registrationNumber: data.registrationNumber || null,
          address: data.address || null,
          currency: data.currency.toUpperCase(),
          timezone: "Asia/Kathmandu",
          weeklyHolidayDay: data.weeklyHolidayDay,
        },
      });

      await tx.companyBranch.create({
        data: {
          organizationId: org.id,
          name: "Head Office",
          code: "HO",
          city: "Kathmandu",
          address: data.address || "Kathmandu, Nepal",
          isHeadOffice: true,
        },
      });

      await tx.workShift.create({
        data: {
          organizationId: org.id,
          name: "Standard Day Shift (Labour Act 2074)",
          code: "STD-DAY",
          startTime: "09:00",
          endTime: "17:30",
          breakMinutes: 30,
          normalDailyMinutes: 480,
          maxWeeklyMinutes: 2880,
          maxDailyOvertimeMinutes: 240,
          maxWeeklyOvertimeMinutes: 1440,
          overtimeMultiplier: 1.5,
          isDefault: true,
        },
      });

      // Default Nepal Salary Structure components
      await tx.salaryComponent.createMany({
        data: [
          {
            organizationId: org.id,
            name: "Basic Salary",
            code: "BASIC",
            type: SalaryComponentType.EARNING,
            isTaxable: true,
            isSsfApplicable: true,
            isBasicComponent: true,
            calculationMethod: CalculationMethod.PERCENT_OF_BASIC,
            defaultValue: 60,
          },
          {
            organizationId: org.id,
            name: "Dearness Allowance",
            code: "DA",
            type: SalaryComponentType.EARNING,
            isTaxable: true,
            isSsfApplicable: false,
            isBasicComponent: false,
            calculationMethod: CalculationMethod.PERCENT_OF_BASIC,
            defaultValue: 20,
          },
          {
            organizationId: org.id,
            name: "House Rent Allowance",
            code: "HRA",
            type: SalaryComponentType.EARNING,
            isTaxable: true,
            isSsfApplicable: false,
            isBasicComponent: false,
            calculationMethod: CalculationMethod.PERCENT_OF_BASIC,
            defaultValue: 20,
          },
        ],
      });

      return org;
    });

    revalidatePath("/organization");
    return actionSuccess({ id: company.id }, `Registered subsidiary ${company.name}.`);
  } catch (error) {
    return actionError(error);
  }
}

export async function updateCompanyConfigAction(
  input: z.infer<typeof updateCompanyConfigSchema>
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const data = updateCompanyConfigSchema.parse(input);

    await prisma.organization.update({
      where: { id: data.id },
      data: {
        name: data.name,
        panVatNumber: data.panVatNumber || null,
        ssfEmployerNumber: data.ssfEmployerNumber || null,
        registrationNumber: data.registrationNumber || null,
        address: data.address || null,
        phone: data.phone || null,
        email: data.email || null,
        currency: data.currency.toUpperCase(),
        weeklyHolidayDay: data.weeklyHolidayDay,
        employeeSsfPercent: data.employeeSsfPercent,
        employerSsfPercent: data.employerSsfPercent,
      },
    });

    revalidatePath("/organization");
    revalidatePath("/payroll");
    revalidatePath("/settings");
    return actionSuccess(undefined, "Company compliance & SSF settings updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createBranchAction(
  input: z.infer<typeof createBranchSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = createBranchSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.companyBranch.create({
      data: {
        organizationId: orgId,
        name: data.name,
        code: data.code,
        city: data.city || null,
        address: data.address || null,
        isHeadOffice: data.isHeadOffice,
      },
    });

    revalidatePath("/organization");
    revalidatePath("/employees");
    return actionSuccess(undefined, "Branch added.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createDesignationAction(
  input: z.infer<typeof createDesignationSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = createDesignationSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.designation.create({
      data: {
        organizationId: orgId,
        title: data.title,
        code: data.code,
        level: data.level,
        description: data.description || null,
      },
    });

    revalidatePath("/organization");
    revalidatePath("/employees");
    return actionSuccess(undefined, "Designation created.");
  } catch (error) {
    return actionError(error);
  }
}
