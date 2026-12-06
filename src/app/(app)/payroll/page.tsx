import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { requireAuth } from "@/modules/auth/rbac";
import { getPayrollWorkspaceData } from "@/modules/payroll/queries";
import { PayrollClient } from "@/components/payroll/payroll-client";

export const dynamic = "force-dynamic";

export default async function PayrollPage() {
  const actor = await requireAuth();
  if (actor.role !== Role.SUPER_ADMIN) {
    redirect("/dashboard");
  }

  const data = await getPayrollWorkspaceData(actor);

  return (
    <PayrollClient
      currency={data.organization?.currency || "NPR"}
      activeEmployeesCount={data.activeEmployeesCount}
      salaryComponents={data.salaryComponents.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        type: c.type,
        isTaxable: c.isTaxable,
        isSsfApplicable: c.isSsfApplicable,
        isBasicComponent: c.isBasicComponent,
        isRecurring: c.isRecurring,
        calculationMethod: c.calculationMethod,
        defaultValue: c.defaultValue,
      }))}
      payrollRuns={data.payrollRuns.map((r) => ({
        id: r.id,
        year: r.year,
        month: r.month,
        status: r.status,
        totalEmployees: r.totalEmployees,
        totalGrossMinor: r.totalGrossMinor,
        totalEmployeeSsfMinor: r.totalEmployeeSsfMinor,
        totalEmployerSsfMinor: r.totalEmployerSsfMinor,
        totalTaxMinor: r.totalTaxMinor,
        totalNetMinor: r.totalNetMinor,
        payslips: r.payslips.map((p) => ({
          id: p.id,
          employeeCode: p.employee.employeeCode,
          fullName: p.employee.fullName,
          departmentName: p.employee.department.name,
          presentDays: p.presentDays,
          overtimeMinutes: p.overtimeMinutes,
          basicSalaryMinor: p.basicSalaryMinor,
          allowancesMinor: p.allowancesMinor,
          overtimePayMinor: p.overtimePayMinor,
          grossSalaryMinor: p.grossSalaryMinor,
          employeeSsfMinor: p.employeeSsfMinor,
          employerSsfMinor: p.employerSsfMinor,
          incomeTaxMinor: p.incomeTaxMinor,
          netSalaryMinor: p.netSalaryMinor,
        })),
      }))}
    />
  );
}
