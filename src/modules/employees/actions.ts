"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { ContractCategory, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseIsoDateToUtc } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { requireAuth, ForbiddenError } from "@/modules/auth/rbac";
import { getStorageProvider } from "@/modules/documents/storage";
import { resolveActiveOrganizationId } from "@/lib/company-context";
import {
  addEducationSchema,
  addExperienceSchema,
  createDepartmentSchema,
  createEmployeeSchema,
  updateEmployeeSchema,
  updateOwnContactSchema,
  CreateDepartmentInput,
  CreateEmployeeInput,
  UpdateEmployeeInput,
  UpdateOwnContactInput,
} from "./schemas";

export async function createEmployeeAction(
  input: CreateEmployeeInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = createEmployeeSchema.parse(input);

    const existingEmail = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingEmail) {
      return { success: false, error: "An account with this work email already exists." };
    }

    const existingCode = await prisma.employeeProfile.findUnique({
      where: { employeeCode: data.employeeCode },
    });
    if (existingCode) {
      return { success: false, error: "Employee code is already assigned." };
    }

    const dept = await prisma.department.findUnique({ where: { id: data.departmentId } });
    if (!dept) {
      return { success: false, error: "Selected department does not exist." };
    }

    const orgId = dept.organizationId || (await resolveActiveOrganizationId(actor));
    const passwordHash = await bcrypt.hash(data.password, 10);
    const joiningDate = parseIsoDateToUtc(data.joiningDate);
    const baseSalaryMinor = Math.round(data.baseSalaryMajor * 100);
    const currentYear = new Date().getUTCFullYear();

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: data.fullName,
          email: data.email,
          passwordHash,
          role: data.role,
          isActive: data.status !== "TERMINATED",
        },
      });

      const employee = await tx.employeeProfile.create({
        data: {
          organizationId: orgId,
          userId: user.id,
          employeeCode: data.employeeCode,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone || null,
          emergencyContact: data.emergencyContact || null,
          emergencyContactRelation: data.emergencyContactRelation || null,
          departmentId: data.departmentId,
          branchId: data.branchId || null,
          designation: data.designation,
          managerId: data.managerId || null,
          joiningDate,
          status: data.status,
          workLocation: data.workLocation || "Headquarters",
          baseSalaryMinor,
          currency: data.currency.toUpperCase(),
          dateOfBirth: data.dateOfBirth ? parseIsoDateToUtc(data.dateOfBirth) : null,
          gender: data.gender ?? null,
          maritalStatus: data.maritalStatus ?? "SINGLE",
          citizenshipNumber: data.citizenshipNumber || null,
          citizenshipIssuedDistrict: data.citizenshipIssuedDistrict || null,
          panNumber: data.panNumber || null,
          currentAddress: data.currentAddress || null,
          permanentAddress: data.permanentAddress || null,
          contractCategory: data.contractCategory ?? ContractCategory.PERMANENT,
          probationEndDate: data.probationEndDate ? parseIsoDateToUtc(data.probationEndDate) : null,
          contractEndDate: data.contractEndDate ? parseIsoDateToUtc(data.contractEndDate) : null,
          noticePeriodDays: data.noticePeriodDays ?? 30,
          workingHoursPerDay: data.workingHoursPerDay ?? 8,
          bankName: data.bankName || null,
          bankBranch: data.bankBranch || null,
          bankAccountNumber: data.bankAccountNumber || null,
          ssfNumber: data.ssfNumber || null,
          ssfEnrolled: data.ssfEnrolled ?? true,
          isVerified: true,
          verifiedAt: new Date(),
        },
      });

      const activeLeaveTypes = await tx.leaveType.findMany({
        where: { organizationId: orgId, isActive: true },
      });

      if (activeLeaveTypes.length > 0) {
        await tx.leaveBalance.createMany({
          data: activeLeaveTypes.map((lt) => ({
            employeeId: employee.id,
            leaveTypeId: lt.id,
            year: currentYear,
            allocated: lt.defaultAnnualQuota,
            used: 0,
            remaining: lt.defaultAnnualQuota,
          })),
        });
      }

      return employee;
    });

    revalidatePath("/employees");
    revalidatePath("/dashboard");
    return actionSuccess({ id: created.id }, "Employee onboarded successfully.");
  } catch (error) {
    return actionError(error);
  }
}

export async function updateEmployeeAction(
  input: UpdateEmployeeInput
): Promise<ActionResult<{ id: string }>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const data = updateEmployeeSchema.parse(input);

    const existing = await prisma.employeeProfile.findUnique({
      where: { id: data.id },
      include: { user: true },
    });

    if (!existing) {
      return { success: false, error: "Employee profile not found." };
    }

    if (data.managerId && data.managerId === data.id) {
      return { success: false, error: "An employee cannot report to themselves." };
    }

    const joiningDate = parseIsoDateToUtc(data.joiningDate);
    const baseSalaryMinor = Math.round(data.baseSalaryMajor * 100);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          name: data.fullName,
          email: data.email,
          role: data.role,
          isActive: data.status !== "TERMINATED",
        },
      });

      await tx.employeeProfile.update({
        where: { id: data.id },
        data: {
          employeeCode: data.employeeCode,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone || null,
          emergencyContact: data.emergencyContact || null,
          emergencyContactRelation: data.emergencyContactRelation ?? existing.emergencyContactRelation,
          departmentId: data.departmentId,
          branchId: data.branchId !== undefined ? data.branchId || null : existing.branchId,
          designation: data.designation,
          managerId: data.managerId || null,
          joiningDate,
          status: data.status,
          workLocation: data.workLocation || "Headquarters",
          baseSalaryMinor,
          currency: data.currency.toUpperCase(),
          dateOfBirth:
            data.dateOfBirth !== undefined
              ? data.dateOfBirth
                ? parseIsoDateToUtc(data.dateOfBirth)
                : null
              : existing.dateOfBirth,
          gender: data.gender !== undefined ? data.gender : existing.gender,
          maritalStatus:
            data.maritalStatus !== undefined ? data.maritalStatus : existing.maritalStatus,
          citizenshipNumber:
            data.citizenshipNumber !== undefined
              ? data.citizenshipNumber || null
              : existing.citizenshipNumber,
          citizenshipIssuedDistrict:
            data.citizenshipIssuedDistrict !== undefined
              ? data.citizenshipIssuedDistrict || null
              : existing.citizenshipIssuedDistrict,
          panNumber: data.panNumber !== undefined ? data.panNumber || null : existing.panNumber,
          currentAddress:
            data.currentAddress !== undefined
              ? data.currentAddress || null
              : existing.currentAddress,
          permanentAddress:
            data.permanentAddress !== undefined
              ? data.permanentAddress || null
              : existing.permanentAddress,
          contractCategory: data.contractCategory ?? existing.contractCategory,
          noticePeriodDays: data.noticePeriodDays ?? existing.noticePeriodDays,
          workingHoursPerDay: data.workingHoursPerDay ?? existing.workingHoursPerDay,
          bankName: data.bankName !== undefined ? data.bankName || null : existing.bankName,
          bankBranch: data.bankBranch !== undefined ? data.bankBranch || null : existing.bankBranch,
          bankAccountNumber:
            data.bankAccountNumber !== undefined
              ? data.bankAccountNumber || null
              : existing.bankAccountNumber,
          ssfNumber: data.ssfNumber !== undefined ? data.ssfNumber || null : existing.ssfNumber,
          ssfEnrolled: data.ssfEnrolled ?? existing.ssfEnrolled,
          isVerified: data.isVerified ?? existing.isVerified,
        },
      });
    });

    revalidatePath("/employees");
    revalidatePath(`/employees/${data.id}`);
    revalidatePath("/dashboard");
    return actionSuccess({ id: data.id }, "Employee profile updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function updateOwnContactAction(
  input: UpdateOwnContactInput
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    if (!actor.employeeId) {
      throw new ForbiddenError("No employee profile is linked to your account.");
    }

    const data = updateOwnContactSchema.parse(input);

    await prisma.employeeProfile.update({
      where: { id: actor.employeeId },
      data: {
        phone: data.phone || null,
        emergencyContact: data.emergencyContact || null,
        ...(data.currentAddress !== undefined
          ? { currentAddress: data.currentAddress || null }
          : {}),
      },
    });

    revalidatePath(`/employees/${actor.employeeId}`);
    revalidatePath("/settings");
    revalidatePath("/employees");
    revalidatePath("/ess");
    return actionSuccess(undefined, "Contact details updated.");
  } catch (error) {
    return actionError(error);
  }
}

export async function addEmployeeEducationAction(
  input: z.infer<typeof addEducationSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    const data = addEducationSchema.parse(input);
    if (actor.role !== Role.SUPER_ADMIN && actor.employeeId !== data.employeeId) {
      throw new ForbiddenError("Not authorized to edit education records.");
    }

    await prisma.employeeEducation.create({
      data: {
        employeeId: data.employeeId,
        degree: data.degree,
        institution: data.institution,
        fieldOfStudy: data.fieldOfStudy || null,
        passedYear: data.passedYear ?? null,
        grade: data.grade || null,
      },
    });

    revalidatePath(`/employees/${data.employeeId}`);
    return actionSuccess(undefined, "Education record added.");
  } catch (error) {
    return actionError(error);
  }
}

export async function addEmployeeExperienceAction(
  input: z.infer<typeof addExperienceSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth();
    const data = addExperienceSchema.parse(input);
    if (actor.role !== Role.SUPER_ADMIN && actor.employeeId !== data.employeeId) {
      throw new ForbiddenError("Not authorized to edit experience records.");
    }

    await prisma.employeeExperience.create({
      data: {
        employeeId: data.employeeId,
        companyName: data.companyName,
        jobTitle: data.jobTitle,
        startDate: parseIsoDateToUtc(data.startDate),
        endDate: data.endDate ? parseIsoDateToUtc(data.endDate) : null,
        responsibilities: data.responsibilities || null,
      },
    });

    revalidatePath(`/employees/${data.employeeId}`);
    return actionSuccess(undefined, "Experience record added.");
  } catch (error) {
    return actionError(error);
  }
}

export async function deleteDocumentAction(documentId: string): Promise<ActionResult<void>> {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const doc = await prisma.document.findUnique({ where: { id: documentId } });
    if (!doc) {
      return { success: false, error: "Document not found." };
    }

    const storage = getStorageProvider(doc.storageDriver);
    await storage.deleteObject(doc.storageKey);

    await prisma.document.delete({ where: { id: documentId } });

    revalidatePath(`/employees/${doc.employeeId}`);
    return actionSuccess(undefined, "Document removed.");
  } catch (error) {
    return actionError(error);
  }
}

export async function createDepartmentAction(
  input: CreateDepartmentInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = createDepartmentSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    const department = await prisma.department.create({
      data: {
        organizationId: orgId,
        name: data.name,
        code: data.code,
        description: data.description || null,
      },
    });

    revalidatePath("/employees");
    revalidatePath("/policies");
    revalidatePath("/organization");
    return actionSuccess({ id: department.id }, "Department created.");
  } catch (error) {
    return actionError(error);
  }
}
