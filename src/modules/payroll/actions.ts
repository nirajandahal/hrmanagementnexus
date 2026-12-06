"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  AttendanceStatus,
  CalculationMethod,
  EmploymentStatus,
  HrRequestStatus,
  HrRequestType,
  LeaveRequestStatus,
  PayrollStatus,
  Role,
  SalaryComponentType,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addUtcDays, getMonthRangeUtc, toUtcDateOnly } from "@/lib/date";
import { ActionResult, actionError, actionSuccess } from "@/lib/action-result";
import { requireAuth } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";
import {
  calculateMonthlyNepalIncomeTaxMinor,
  calculateNepalSsf,
  calculateOvertimePayMinor,
} from "./nepal-payroll";

const createComponentSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(2).max(20).toUpperCase(),
  type: z.nativeEnum(SalaryComponentType),
  isTaxable: z.boolean().default(true),
  isSsfApplicable: z.boolean().default(false),
  isBasicComponent: z.boolean().default(false),
  isRecurring: z.boolean().default(true),
  calculationMethod: z.nativeEnum(CalculationMethod).default(CalculationMethod.FIXED),
  defaultValue: z.coerce.number().min(0),
});

export async function createSalaryComponentAction(
  input: z.infer<typeof createComponentSchema>
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const data = createComponentSchema.parse(input);
    const orgId = await resolveActiveOrganizationId(actor);

    await prisma.salaryComponent.create({
      data: {
        organizationId: orgId,
        name: data.name,
        code: data.code,
        type: data.type,
        isTaxable: data.isTaxable,
        isSsfApplicable: data.isSsfApplicable,
        isBasicComponent: data.isBasicComponent,
        isRecurring: data.isRecurring,
        calculationMethod: data.calculationMethod,
        defaultValue: data.defaultValue,
      },
    });

    revalidatePath("/payroll");
    return actionSuccess(undefined, "Salary component added.");
  } catch (error) {
    return actionError(error);
  }
}

export async function generatePayrollRunAction(
  year: number,
  month: number
): Promise<ActionResult<{ runId: string }>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const orgId = await resolveActiveOrganizationId(actor);
    const { start, end, daysInMonth } = getMonthRangeUtc(year, month);

    const existingRun = await prisma.payrollRun.findUnique({
      where: { organizationId_year_month: { organizationId: orgId, year, month } },
    });
    if (existingRun && existingRun.status === PayrollStatus.LOCKED) {
      return { success: false, error: "Payroll for this month is already locked." };
    }

    const [org, employees, components, attendanceLogs, approvedLeaves, holidays, approvedLoans] =
      await Promise.all([
        prisma.organization.findUniqueOrThrow({ where: { id: orgId } }),
        prisma.employeeProfile.findMany({
          where: { organizationId: orgId, status: { not: EmploymentStatus.TERMINATED } },
          include: {
            salaryComponents: { include: { component: true } },
          },
          orderBy: { employeeCode: "asc" },
        }),
        prisma.salaryComponent.findMany({
          where: { organizationId: orgId, isActive: true },
        }),
        prisma.attendanceLog.findMany({
          where: {
            date: { gte: start, lte: end },
            employee: { organizationId: orgId },
          },
        }),
        prisma.leaveRequest.findMany({
          where: {
            status: LeaveRequestStatus.APPROVED,
            startDate: { lte: end },
            endDate: { gte: start },
            employee: { organizationId: orgId },
          },
          include: { leaveType: { select: { isPaid: true } } },
        }),
        prisma.publicHoliday.findMany({
          where: { organizationId: orgId, date: { gte: start, lte: end } },
        }),
        prisma.hrRequest.findMany({
          where: {
            status: HrRequestStatus.HR_APPROVED,
            type: { in: [HrRequestType.LOAN, HrRequestType.ADVANCE_SALARY] },
            employee: { organizationId: orgId },
          },
        }),
      ]);

    // Working days in month (excluding org.weeklyHolidayDay & PublicHolidays)
    const holidaySet = new Set(holidays.map((h) => toUtcDateOnly(h.date).getTime()));
    let workingDays = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(Date.UTC(year, month - 1, d));
      if (dt.getUTCDay() !== org.weeklyHolidayDay && !holidaySet.has(dt.getTime())) {
        workingDays += 1;
      }
    }
    workingDays = Math.max(1, workingDays);

    const ssfRates = {
      employeePfPercent: org.employeePfPercent,
      employeeSstPercent: Math.max(0, org.employeeSsfPercent - org.employeePfPercent),
      employerPfPercent: org.employerPfPercent,
      employerGratuityPct: org.employerGratuityPct,
      employerInsurancePct: org.employerInsurancePct,
      employerSstPct: org.employerSstPct,
    };

    const payslipPayloads = employees.map((emp) => {
      const empLogs = attendanceLogs.filter((l) => l.employeeId === emp.id);
      let presentDays = 0;
      let overtimeMinutes = 0;
      for (const l of empLogs) {
        if (l.status === AttendanceStatus.PRESENT) presentDays += 1;
        else if (l.status === AttendanceStatus.HALF_DAY) presentDays += 0.5;
        overtimeMinutes += l.overtimeMinutes;
      }

      let paidLeaveDays = 0;
      let unpaidLeaveDays = 0;
      const empLeaves = approvedLeaves.filter((lr) => lr.employeeId === emp.id);
      for (const lr of empLeaves) {
        let cursor = toUtcDateOnly(lr.startDate < start ? start : lr.startDate);
        const rangeEnd = toUtcDateOnly(lr.endDate > end ? end : lr.endDate);
        let overlapDays = 0;
        while (cursor <= rangeEnd) {
          if (
            cursor.getUTCDay() !== org.weeklyHolidayDay &&
            !holidaySet.has(cursor.getTime())
          ) {
            overlapDays += lr.isHalfDay ? 0.5 : 1;
          }
          cursor = addUtcDays(cursor, 1);
        }
        if (lr.leaveType.isPaid) paidLeaveDays += overlapDays;
        else unpaidLeaveDays += overlapDays;
      }

      // Monthly gross package from static baseSalaryMinor (which is stored as annual or monthly?
      // Seed stores annual e.g. 14500000; treat >= 12000000 as annual -> /12, or use employee salary components!)
      const customBasic = emp.salaryComponents.find((sc) => sc.component.isBasicComponent);
      const monthlyPackageMinor =
        emp.baseSalaryMinor >= 1_200_000 ? Math.round(emp.baseSalaryMinor / 12) : emp.baseSalaryMinor;

      const basicRatio = 0.6;
      const fullBasicMinor = customBasic
        ? customBasic.amountMinor
        : Math.round(monthlyPackageMinor * basicRatio);

      // Pro-rate unpaid leave deduction
      const payableRatio = Math.max(0, (workingDays - unpaidLeaveDays) / workingDays);
      const basicSalaryMinor = Math.round(fullBasicMinor * payableRatio);

      // Calculate Allowances from assigned or default components
      const earningsBreakdown: Array<{ name: string; code: string; amountMinor: number; taxable: boolean }> = [
        { name: "Basic Salary", code: "BASIC", amountMinor: basicSalaryMinor, taxable: true },
      ];

      let allowancesMinor = 0;
      let taxableEarningsMinor = basicSalaryMinor;
      let bonusMinor = 0;

      const nonBasicEarnings = components.filter(
        (c) => c.type === SalaryComponentType.EARNING && !c.isBasicComponent
      );

      if (emp.salaryComponents.some((sc) => !sc.component.isBasicComponent)) {
        for (const sc of emp.salaryComponents) {
          if (sc.component.isBasicComponent || sc.component.type !== SalaryComponentType.EARNING) continue;
          const amt = Math.round(sc.amountMinor * payableRatio);
          earningsBreakdown.push({
            name: sc.component.name,
            code: sc.component.code,
            amountMinor: amt,
            taxable: sc.component.isTaxable,
          });
          if (sc.component.code.includes("BONUS")) bonusMinor += amt;
          else allowancesMinor += amt;
          if (sc.component.isTaxable) taxableEarningsMinor += amt;
        }
      } else if (nonBasicEarnings.length > 0) {
        // Split remaining 40% across default non-basic earning components proportionally or via defaultValue
        for (const comp of nonBasicEarnings) {
          if (!comp.isRecurring) continue;
          const rawAmt =
            comp.calculationMethod === CalculationMethod.PERCENT_OF_BASIC
              ? Math.round((basicSalaryMinor * comp.defaultValue) / 100)
              : Math.round(comp.defaultValue * payableRatio);
          if (rawAmt <= 0) continue;
          earningsBreakdown.push({
            name: comp.name,
            code: comp.code,
            amountMinor: rawAmt,
            taxable: comp.isTaxable,
          });
          allowancesMinor += rawAmt;
          if (comp.isTaxable) taxableEarningsMinor += rawAmt;
        }
      } else {
        // Standard 40% allowance fallback
        allowancesMinor = Math.round((monthlyPackageMinor - fullBasicMinor) * payableRatio);
        taxableEarningsMinor += allowancesMinor;
        earningsBreakdown.push({
          name: "Allowances (HRA / Dearness)",
          code: "ALLOW",
          amountMinor: allowancesMinor,
          taxable: true,
        });
      }

      const overtimePayMinor = calculateOvertimePayMinor(fullBasicMinor, overtimeMinutes, 1.5);
      if (overtimePayMinor > 0) {
        earningsBreakdown.push({
          name: "Overtime Pay (1.5x)",
          code: "OT",
          amountMinor: overtimePayMinor,
          taxable: true,
        });
        taxableEarningsMinor += overtimePayMinor;
      }

      const grossSalaryMinor = basicSalaryMinor + allowancesMinor + overtimePayMinor + bonusMinor;

      // SSF calculation on applicable basic remuneration
      const ssfBase = emp.ssfContributionBaseMinor ?? fullBasicMinor;
      const ssf = calculateNepalSsf(ssfBase, emp.ssfEnrolled, ssfRates);

      const incomeTaxMinor = calculateMonthlyNepalIncomeTaxMinor({
        monthlyTaxableGrossMinor: taxableEarningsMinor,
        monthlyEmployeeSsfMinor: ssf.employeeSsfMinor,
        maritalStatus: emp.maritalStatus,
        ssfEnrolled: emp.ssfEnrolled,
      });

      // Loans / Advances from approved HrRequests
      let loanDeductionMinor = 0;
      let advanceDeductionMinor = 0;
      const empReqs = approvedLoans.filter((r) => r.employeeId === emp.id);
      for (const req of empReqs) {
        if (!req.requestedAmountMinor) continue;
        if (req.type === HrRequestType.ADVANCE_SALARY) {
          advanceDeductionMinor += req.requestedAmountMinor;
        } else if (req.type === HrRequestType.LOAN) {
          const months = Math.max(1, req.installmentMonths ?? 6);
          loanDeductionMinor += Math.round(req.requestedAmountMinor / months);
        }
      }

      const totalDeductionsMinor =
        ssf.employeeSsfMinor + incomeTaxMinor + loanDeductionMinor + advanceDeductionMinor;
      const netSalaryMinor = Math.max(0, grossSalaryMinor - totalDeductionsMinor);

      const deductionsBreakdown = [
        { name: "Employee SSF (PF 10% + SST 1%)", code: "EMP_SSF", amountMinor: ssf.employeeSsfMinor },
        { name: "Income Tax (TDS)", code: "TAX", amountMinor: incomeTaxMinor },
        ...(loanDeductionMinor > 0
          ? [{ name: "Loan Installment", code: "LOAN", amountMinor: loanDeductionMinor }]
          : []),
        ...(advanceDeductionMinor > 0
          ? [{ name: "Salary Advance", code: "ADV", amountMinor: advanceDeductionMinor }]
          : []),
      ];

      return {
        employeeId: emp.id,
        year,
        month,
        workingDays,
        presentDays,
        paidLeaveDays,
        unpaidLeaveDays,
        overtimeMinutes,
        basicSalaryMinor,
        allowancesMinor,
        overtimePayMinor,
        bonusMinor,
        grossSalaryMinor,
        employeePfMinor: ssf.employeePfMinor,
        employeeSstMinor: ssf.employeeSstMinor,
        employeeSsfMinor: ssf.employeeSsfMinor,
        employerPfMinor: ssf.employerPfMinor,
        employerGratuityMinor: ssf.employerGratuityMinor,
        employerInsuranceMinor: ssf.employerInsuranceMinor,
        employerSstMinor: ssf.employerSstMinor,
        employerSsfMinor: ssf.employerSsfMinor,
        incomeTaxMinor,
        loanDeductionMinor,
        advanceDeductionMinor,
        otherDeductionMinor: 0,
        totalDeductionsMinor,
        netSalaryMinor,
        earningsBreakdown,
        deductionsBreakdown,
      };
    });

    const totals = payslipPayloads.reduce(
      (acc, p) => {
        acc.totalGrossMinor += p.grossSalaryMinor;
        acc.totalEmployeeSsfMinor += p.employeeSsfMinor;
        acc.totalEmployerSsfMinor += p.employerSsfMinor;
        acc.totalTaxMinor += p.incomeTaxMinor;
        acc.totalNetMinor += p.netSalaryMinor;
        return acc;
      },
      {
        totalGrossMinor: 0,
        totalEmployeeSsfMinor: 0,
        totalEmployerSsfMinor: 0,
        totalTaxMinor: 0,
        totalNetMinor: 0,
      }
    );

    const run = await prisma.$transaction(async (tx) => {
      if (existingRun) {
        await tx.payslip.deleteMany({ where: { payrollRunId: existingRun.id } });
        const updated = await tx.payrollRun.update({
          where: { id: existingRun.id },
          data: {
            status: PayrollStatus.DRAFT,
            totalEmployees: payslipPayloads.length,
            ...totals,
          },
        });
        await tx.payslip.createMany({
          data: payslipPayloads.map((p) => ({ ...p, payrollRunId: updated.id })),
        });
        return updated;
      }

      const created = await tx.payrollRun.create({
        data: {
          organizationId: orgId,
          year,
          month,
          status: PayrollStatus.DRAFT,
          totalEmployees: payslipPayloads.length,
          ...totals,
        },
      });
      await tx.payslip.createMany({
        data: payslipPayloads.map((p) => ({ ...p, payrollRunId: created.id })),
      });
      return created;
    });

    revalidatePath("/payroll");
    revalidatePath("/ess");
    return actionSuccess({ runId: run.id }, `Payroll generated for ${payslipPayloads.length} employee(s).`);
  } catch (error) {
    return actionError(error);
  }
}

export async function advancePayrollStatusAction(
  runId: string,
  nextStatus: PayrollStatus
): Promise<ActionResult<void>> {
  try {
    const actor = await requireAuth([Role.SUPER_ADMIN]);
    const run = await prisma.payrollRun.findUnique({ where: { id: runId } });
    if (!run) return { success: false, error: "Payroll run not found." };
    if (run.status === PayrollStatus.LOCKED) {
      return { success: false, error: "Payroll run is already locked." };
    }

    await prisma.payrollRun.update({
      where: { id: runId },
      data: {
        status: nextStatus,
        hrVerifiedById:
          nextStatus === PayrollStatus.HR_VERIFIED ? actor.employeeId : run.hrVerifiedById,
        hrVerifiedAt:
          nextStatus === PayrollStatus.HR_VERIFIED ? new Date() : run.hrVerifiedAt,
        financeApprovedById:
          nextStatus === PayrollStatus.FINANCE_APPROVED
            ? actor.employeeId
            : run.financeApprovedById,
        financeApprovedAt:
          nextStatus === PayrollStatus.FINANCE_APPROVED ? new Date() : run.financeApprovedAt,
        lockedAt: nextStatus === PayrollStatus.LOCKED ? new Date() : run.lockedAt,
      },
    });

    revalidatePath("/payroll");
    revalidatePath("/ess");
    return actionSuccess(undefined, `Payroll moved to ${nextStatus.replace("_", " ")}.`);
  } catch (error) {
    return actionError(error);
  }
}
