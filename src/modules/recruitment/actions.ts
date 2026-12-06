"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import {
  CandidateStage,
  ContractCategory,
  EmploymentStatus,
  ManpowerStatus,
  Role,
  VacancyStatus,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseIsoDateToUtc } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

const manpowerSchema = z.object({
  departmentId: z.string().min(1),
  designationTitle: z.string().trim().min(2).max(100),
  headcount: z.coerce.number().int().min(1).max(50),
  employmentCategory: z.nativeEnum(ContractCategory).default(ContractCategory.PERMANENT),
  justification: z.string().trim().min(5).max(500),
});

const vacancySchema = z.object({
  manpowerRequestId: z.string().optional().or(z.literal("")),
  departmentId: z.string().min(1),
  title: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(24).toUpperCase(),
  employmentCategory: z.nativeEnum(ContractCategory).default(ContractCategory.PERMANENT),
  description: z.string().trim().min(10).max(2000),
  workingHoursDesc: z.string().trim().min(3).max(200),
  probationMonths: z.coerce.number().int().min(0).max(12).default(6),
  noticePeriodDays: z.coerce.number().int().min(0).max(180).default(30),
  salaryMinMajor: z.coerce.number().min(0).default(0),
  salaryMaxMajor: z.coerce.number().min(0).default(0),
  closingDate: z.string().optional().or(z.literal("")),
});

const candidateSchema = z.object({
  vacancyId: z.string().min(1),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  coverNote: z.string().trim().max(600).optional().or(z.literal("")),
  cvSummary: z.string().trim().max(1500).optional().or(z.literal("")),
});

const updateStageSchema = z.object({
  applicationId: z.string().min(1),
  stage: z.nativeEnum(CandidateStage),
  interviewDate: z.string().optional().or(z.literal("")),
  interviewNotes: z.string().trim().max(1000).optional().or(z.literal("")),
  evaluationScore: z.coerce.number().int().min(0).max(100).optional(),
  offerSalaryMajor: z.coerce.number().min(0).optional(),
  probationMonths: z.coerce.number().int().min(0).max(12).optional(),
  noticePeriodDays: z.coerce.number().int().min(0).max(180).optional(),
  proposedStartDate: z.string().optional().or(z.literal("")),
  agreementAccepted: z.boolean().optional(),
});

export async function createManpowerRequestAction(
  input: z.infer<typeof manpowerSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    if (!actor.employeeId) throw new ForbiddenError("Employee profile required.");
    const data = manpowerSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.manpowerRequest.create({
      data: {
        organizationId: orgId,
        departmentId: data.departmentId,
        requestedById: actor.employeeId,
        designationTitle: data.designationTitle,
        headcount: data.headcount,
        employmentCategory: data.employmentCategory,
        justification: data.justification,
        status: ManpowerStatus.PENDING_DEPT_HEAD,
      },
    });

    revalidatePath("/recruitment");
    return actionSuccess(undefined, "Manpower requisition submitted.");
  } catch (error) {
    return actionError(error);
  }
}

export async function reviewManpowerRequestAction(
  id: string,
  decision: "APPROVE" | "REJECT",
  comment?: string
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const req = await prisma.manpowerRequest.findUnique({ where: { id } });
    if (!req) return { success: false, error: "Manpower request not found." };

    if (decision === "REJECT") {
      await prisma.manpowerRequest.update({
        where: { id },
        data: { status: ManpowerStatus.REJECTED, reviewComment: comment || null },
      });
      revalidatePath("/recruitment");
      return actionSuccess(undefined, "Manpower request rejected.");
    }

    if (req.status === ManpowerStatus.PENDING_DEPT_HEAD) {
      await prisma.manpowerRequest.update({
        where: { id },
        data: {
          status:
            actor.role === Role.SUPER_ADMIN ? ManpowerStatus.APPROVED : ManpowerStatus.PENDING_HR,
          deptHeadApprovedById: actor.employeeId,
          hrApprovedById: actor.role === Role.SUPER_ADMIN ? actor.employeeId : null,
          reviewComment: comment || null,
        },
      });
    } else if (req.status === ManpowerStatus.PENDING_HR) {
      if (actor.role !== Role.SUPER_ADMIN) {
        throw new ForbiddenError("Final manpower approval requires HR Admin.");
      }
      await prisma.manpowerRequest.update({
        where: { id },
        data: {
          status: ManpowerStatus.APPROVED,
          hrApprovedById: actor.employeeId,
          reviewComment: comment || null,
        },
      });
    }

    revalidatePath("/recruitment");
    return actionSuccess(undefined, "Manpower request updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createJobVacancyAction(
  input: z.infer<typeof vacancySchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = vacancySchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.jobVacancy.create({
      data: {
        organizationId: orgId,
        manpowerRequestId: data.manpowerRequestId || null,
        departmentId: data.departmentId,
        title: data.title,
        code: data.code,
        employmentCategory: data.employmentCategory,
        description: data.description,
        workingHoursDesc: data.workingHoursDesc,
        probationMonths: data.probationMonths,
        noticePeriodDays: data.noticePeriodDays,
        salaryMinMinor: Math.round(data.salaryMinMajor * 100),
        salaryMaxMinor: Math.round(data.salaryMaxMajor * 100),
        closingDate: data.closingDate ? parseIsoDateToUtc(data.closingDate) : null,
        status: VacancyStatus.OPEN,
      },
    });

    revalidatePath("/recruitment");
    return actionSuccess(undefined, "Job vacancy published.");
  } catch (error) {
    return actionError(error);
  }
}

export async function submitCandidateAction(
  input: z.infer<typeof candidateSchema>
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const data = candidateSchema.parse(input);

    const vacancy = await prisma.jobVacancy.findUnique({ where: { id: data.vacancyId } });
    if (!vacancy) return { success: false, error: "Vacancy not found." };

    await prisma.candidateApplication.create({
      data: {
        vacancyId: data.vacancyId,
        fullName: data.fullName,
        email: data.email,
        phone: data.phone || null,
        coverNote: data.coverNote || null,
        cvSummary: data.cvSummary || null,
        probationMonths: vacancy.probationMonths,
        noticePeriodDays: vacancy.noticePeriodDays,
        stage: CandidateStage.APPLIED,
      },
    });

    revalidatePath("/recruitment");
    return actionSuccess(undefined, "Candidate added to pipeline.");
  } catch (error) {
    return actionError(error);
  }
}

export async function advanceCandidateStageAction(
  input: z.infer<typeof updateStageSchema>
): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN, Role.MANAGER]);
    const data = updateStageSchema.parse(input);

    await prisma.candidateApplication.update({
      where: { id: data.applicationId },
      data: {
        stage: data.stage,
        interviewDate: data.interviewDate ? new Date(data.interviewDate) : undefined,
        interviewNotes: data.interviewNotes ?? undefined,
        evaluationScore: data.evaluationScore ?? undefined,
        offerSalaryMinor:
          data.offerSalaryMajor !== undefined
            ? Math.round(data.offerSalaryMajor * 100)
            : undefined,
        probationMonths: data.probationMonths ?? undefined,
        noticePeriodDays: data.noticePeriodDays ?? undefined,
        proposedStartDate: data.proposedStartDate
          ? parseIsoDateToUtc(data.proposedStartDate)
          : undefined,
        agreementAccepted: data.agreementAccepted ?? undefined,
      },
    });

    revalidatePath("/recruitment");
    return actionSuccess(undefined, "Candidate pipeline updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function onboardCandidateAsEmployeeAction(
  applicationId: string,
  employeeCode: string
): Promise<ActionResult<{ employeeId: string }>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);

    const app = await prisma.candidateApplication.findUnique({
      where: { id: applicationId },
      include: { vacancy: true },
    });

    if (!app) return { success: false, error: "Candidate application not found." };
    if (app.convertedEmployeeId) {
      return { success: false, error: "Candidate has already been onboarded." };
    }

    const existingUser = await prisma.user.findUnique({ where: { email: app.email } });
    if (existingUser) {
      return { success: false, error: "An employee account with this email already exists." };
    }

    const passwordHash = await bcrypt.hash("Password123!", 10);
    const joiningDate = app.proposedStartDate ?? new Date();
    const probationEndDate = new Date(joiningDate.getTime());
    probationEndDate.setUTCMonth(probationEndDate.getUTCMonth() + app.probationMonths);

    const salaryMinor = app.offerSalaryMinor ?? app.vacancy.salaryMinMinor ?? 6000000;
    const currentYear = new Date().getUTCFullYear();

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: app.fullName,
          email: app.email,
          passwordHash,
          role: Role.EMPLOYEE,
          isActive: true,
        },
      });

      const emp = await tx.employeeProfile.create({
        data: {
          organizationId: app.vacancy.organizationId,
          userId: user.id,
          employeeCode: employeeCode.trim().toUpperCase(),
          fullName: app.fullName,
          email: app.email,
          phone: app.phone,
          departmentId: app.vacancy.departmentId,
          designation: app.vacancy.title,
          joiningDate,
          status: EmploymentStatus.ACTIVE,
          contractCategory: app.vacancy.employmentCategory,
          probationEndDate: app.probationMonths > 0 ? probationEndDate : null,
          noticePeriodDays: app.noticePeriodDays,
          baseSalaryMinor: salaryMinor,
          currency: "NPR",
          isVerified: true,
          verifiedAt: new Date(),
        },
      });

      const leaveTypes = await tx.leaveType.findMany({
        where: { organizationId: app.vacancy.organizationId, isActive: true },
      });

      if (leaveTypes.length > 0) {
        await tx.leaveBalance.createMany({
          data: leaveTypes.map((lt) => ({
            employeeId: emp.id,
            leaveTypeId: lt.id,
            year: currentYear,
            allocated: lt.defaultAnnualQuota,
            used: 0,
            remaining: lt.defaultAnnualQuota,
          })),
        });
      }

      await tx.candidateApplication.update({
        where: { id: app.id },
        data: {
          stage: CandidateStage.HIRED,
          agreementAccepted: true,
          convertedEmployeeId: emp.id,
        },
      });

      return emp;
    });

    revalidatePath("/recruitment");
    revalidatePath("/employees");
    revalidatePath("/dashboard");
    return actionSuccess(
      { employeeId: created.id },
      `Onboarded ${app.fullName} as ${created.employeeCode}.`
    );
  } catch (error) {
    return actionError(error);
  }
}
