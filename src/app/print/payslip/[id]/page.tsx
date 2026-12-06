import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";
import { formatCurrencyMinor, formatMinutesToHours } from "@/lib/utils";
import { PrintToolbar } from "@/components/print/print-button";

export const dynamic = "force-dynamic";

export default async function PrintablePayslipPage({
  params,
}: {
  params: { id: string };
}) {
  const actor = await requireAuth();

  const payslip = await prisma.payslip.findUnique({
    where: { id: params.id },
    include: {
      payrollRun: {
        include: {
          organization: true,
        },
      },
      employee: {
        include: {
          department: true,
          branch: true,
        },
      },
    },
  });

  if (!payslip) {
    notFound();
  }

  if (actor.role !== Role.SUPER_ADMIN && actor.employeeId !== payslip.employeeId) {
    throw new ForbiddenError("You can only view your own payslip.");
  }

  const org = payslip.payrollRun.organization;
  const emp = payslip.employee;
  const currency = org.currency || emp.currency || "NPR";
  const periodLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(payslip.year, payslip.month - 1, 1)));

  return (
    <div className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm print:border-0 print:p-4 print:shadow-none">
        <PrintToolbar
          backHref={actor.role === Role.SUPER_ADMIN ? "/payroll" : "/ess"}
          title={`Payslip · ${periodLabel}`}
        />

        {/* Letterhead */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{org.name}</h1>
            <p className="text-xs text-slate-500">
              {org.address || "Kathmandu, Nepal"}
              {org.panVatNumber ? ` · PAN/VAT: ${org.panVatNumber}` : ""}
              {org.ssfEmployerNumber ? ` · SSF Employer: ${org.ssfEmployerNumber}` : ""}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              Monthly Salary Statement
            </p>
            <p className="text-lg font-bold text-slate-900">{periodLabel}</p>
            <p className="text-xs text-slate-500">
              Run Status: {payslip.payrollRun.status.replaceAll("_", " ")}
            </p>
          </div>
        </div>

        {/* Employee Summary */}
        <div className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-4">
          <div>
            <p className="text-slate-400">Employee</p>
            <p className="mt-0.5 font-semibold text-slate-900">{emp.fullName}</p>
            <p className="text-slate-500">{emp.employeeCode}</p>
          </div>
          <div>
            <p className="text-slate-400">Designation & Dept</p>
            <p className="mt-0.5 font-semibold text-slate-900">{emp.designation}</p>
            <p className="text-slate-500">{emp.department.name}</p>
          </div>
          <div>
            <p className="text-slate-400">Tax & SSF IDs</p>
            <p className="mt-0.5 font-semibold text-slate-900">PAN: {emp.panNumber || "N/A"}</p>
            <p className="text-slate-500">SSF: {emp.ssfNumber || "N/A"}</p>
          </div>
          <div>
            <p className="text-slate-400">Bank Disbursement</p>
            <p className="mt-0.5 font-semibold text-slate-900">{emp.bankName || "Pending"}</p>
            <p className="text-slate-500">{emp.bankAccountNumber || "—"}</p>
          </div>
        </div>

        {/* Attendance Snapshot */}
        <div className="mt-4 grid grid-cols-4 gap-3 text-center text-xs">
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-slate-400">Working Days</p>
            <p className="mt-0.5 font-bold text-slate-900">{payslip.workingDays}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-slate-400">Days Present</p>
            <p className="mt-0.5 font-bold text-slate-900">{payslip.presentDays}</p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-slate-400">Paid / Unpaid Leave</p>
            <p className="mt-0.5 font-bold text-slate-900">
              {payslip.paidLeaveDays}d / {payslip.unpaidLeaveDays}d
            </p>
          </div>
          <div className="rounded-lg border border-slate-200 p-2.5">
            <p className="text-slate-400">Overtime (1.5x)</p>
            <p className="mt-0.5 font-bold text-blue-700">
              {formatMinutesToHours(payslip.overtimeMinutes)}
            </p>
          </div>
        </div>

        {/* Earnings & Deductions Table */}
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
              Earnings
            </div>
            <div className="divide-y divide-slate-100 px-4 text-sm">
              <div className="flex justify-between py-2.5">
                <span>Basic Salary</span>
                <span className="font-medium">
                  {formatCurrencyMinor(payslip.basicSalaryMinor, currency)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span>Allowances & Benefits</span>
                <span className="font-medium">
                  {formatCurrencyMinor(payslip.allowancesMinor, currency)}
                </span>
              </div>
              {payslip.overtimePayMinor > 0 && (
                <div className="flex justify-between py-2.5">
                  <span>Overtime Pay (1.5x)</span>
                  <span className="font-medium">
                    {formatCurrencyMinor(payslip.overtimePayMinor, currency)}
                  </span>
                </div>
              )}
              {payslip.bonusMinor > 0 && (
                <div className="flex justify-between py-2.5">
                  <span>Bonus</span>
                  <span className="font-medium">
                    {formatCurrencyMinor(payslip.bonusMinor, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between bg-slate-50/70 py-3 font-bold text-slate-900">
                <span>Gross Earnings</span>
                <span>{formatCurrencyMinor(payslip.grossSalaryMinor, currency)}</span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
              Deductions
            </div>
            <div className="divide-y divide-slate-100 px-4 text-sm">
              <div className="flex justify-between py-2.5">
                <span>Employee SSF (PF 10% + SST 1%)</span>
                <span className="font-medium">
                  {formatCurrencyMinor(payslip.employeeSsfMinor, currency)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span>Income Tax (TDS)</span>
                <span className="font-medium">
                  {formatCurrencyMinor(payslip.incomeTaxMinor, currency)}
                </span>
              </div>
              {payslip.loanDeductionMinor > 0 && (
                <div className="flex justify-between py-2.5">
                  <span>Loan Installment</span>
                  <span className="font-medium">
                    {formatCurrencyMinor(payslip.loanDeductionMinor, currency)}
                  </span>
                </div>
              )}
              {payslip.advanceDeductionMinor > 0 && (
                <div className="flex justify-between py-2.5">
                  <span>Salary Advance</span>
                  <span className="font-medium">
                    {formatCurrencyMinor(payslip.advanceDeductionMinor, currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between bg-slate-50/70 py-3 font-bold text-rose-700">
                <span>Total Deductions</span>
                <span>{formatCurrencyMinor(payslip.totalDeductionsMinor, currency)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Employer SSF Ledger (31% Statutory Record) */}
        <div className="mt-6 rounded-lg border border-blue-200 bg-blue-50/40 p-4 text-xs">
          <p className="font-semibold uppercase tracking-wider text-blue-800">
            Social Security Fund (31% Statutory Breakdown)
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <p className="text-slate-500">Emp PF (10%)</p>
              <p className="font-semibold text-slate-900">
                {formatCurrencyMinor(payslip.employeePfMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Emp SST (1%)</p>
              <p className="font-semibold text-slate-900">
                {formatCurrencyMinor(payslip.employeeSstMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Er PF (10%)</p>
              <p className="font-semibold text-slate-900">
                {formatCurrencyMinor(payslip.employerPfMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Er Gratuity (8.33%)</p>
              <p className="font-semibold text-slate-900">
                {formatCurrencyMinor(payslip.employerGratuityMinor, currency)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Er Insurance (1.67%)</p>
              <p className="font-semibold text-slate-900">
                {formatCurrencyMinor(payslip.employerInsuranceMinor, currency)}
              </p>
            </div>
          </div>
        </div>

        {/* Net Payable */}
        <div className="mt-6 flex items-center justify-between rounded-xl bg-slate-900 px-6 py-4 text-white">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-300">Net Salary Payable</p>
            <p className="text-xs text-slate-400">System-generated salary statement</p>
          </div>
          <p className="text-2xl font-bold">
            {formatCurrencyMinor(payslip.netSalaryMinor, currency)}
          </p>
        </div>
      </div>
    </div>
  );
}
