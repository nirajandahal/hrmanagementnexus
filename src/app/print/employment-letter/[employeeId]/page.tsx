import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";
import { formatCurrencyMinor } from "@/lib/utils";
import { formatDisplayDate } from "@/lib/date";
import { PrintToolbar } from "@/components/print/print-button";

export const dynamic = "force-dynamic";

export default async function PrintableEmploymentAgreementPage({
  params,
}: {
  params: { employeeId: string };
}) {
  const actor = await requireAuth();

  const emp = await prisma.employeeProfile.findUnique({
    where: { id: params.employeeId },
    include: {
      organization: true,
      department: true,
      branch: true,
    },
  });

  if (!emp) {
    notFound();
  }

  if (actor.role !== Role.SUPER_ADMIN && actor.employeeId !== emp.id) {
    throw new ForbiddenError("You are not authorized to view this employment agreement.");
  }

  const org = emp.organization;
  const currency = org.currency || emp.currency || "NPR";

  return (
    <div className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-10 shadow-sm print:border-0 print:p-6 print:shadow-none">
        <PrintToolbar
          backHref={`/employees/${emp.id}`}
          title={`Employment Agreement · ${emp.employeeCode}`}
        />

        <div className="border-b-2 border-slate-900 pb-4">
          <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
          <p className="mt-1 text-xs text-slate-600">
            {org.address || "Kathmandu, Nepal"}
            {org.panVatNumber ? ` · PAN/VAT: ${org.panVatNumber}` : ""}
            {org.ssfEmployerNumber ? ` · SSF Employer No: ${org.ssfEmployerNumber}` : ""}
          </p>
        </div>

        <h2 className="mt-6 text-center text-lg font-bold uppercase tracking-wider text-slate-900">
          Written Employment Agreement (Labour Act, 2074)
        </h2>

        <div className="mt-6 space-y-4 text-sm leading-6 text-slate-800">
          <p>
            This Employment Agreement is entered into on{" "}
            <strong>{formatDisplayDate(emp.joiningDate)}</strong> between{" "}
            <strong>{org.name}</strong> (&ldquo;Employer&rdquo;) and{" "}
            <strong>{emp.fullName}</strong> (Employee Code: <strong>{emp.employeeCode}</strong>
            {emp.citizenshipNumber ? `, Citizenship No: ${emp.citizenshipNumber}` : ""}
            {emp.panNumber ? `, PAN: ${emp.panNumber}` : ""}).
          </p>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-slate-400">Position & Department</p>
                <p className="font-semibold text-slate-900">
                  {emp.designation} · {emp.department.name}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Employment Category</p>
                <p className="font-semibold text-slate-900">
                  {emp.contractCategory.replaceAll("_", " ")}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Effective Start Date</p>
                <p className="font-semibold text-slate-900">
                  {formatDisplayDate(emp.joiningDate)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Work Location / Branch</p>
                <p className="font-semibold text-slate-900">
                  {emp.branch?.name || emp.workLocation || "Head Office"}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Working Hours & Rest Interval</p>
                <p className="font-semibold text-slate-900">
                  {emp.workingHoursPerDay} hrs/day (max 48 hrs/week, 30-min rest after 5 hrs)
                </p>
              </div>
              <div>
                <p className="text-slate-400">Notice Period</p>
                <p className="font-semibold text-slate-900">{emp.noticePeriodDays} days</p>
              </div>
              <div>
                <p className="text-slate-400">Remuneration Package</p>
                <p className="font-semibold text-slate-900">
                  {formatCurrencyMinor(emp.baseSalaryMinor, currency)}
                </p>
              </div>
              <div>
                <p className="text-slate-400">Social Security Fund (SSF)</p>
                <p className="font-semibold text-slate-900">
                  {emp.ssfEnrolled
                    ? `Enrolled (11% Employee + 20% Employer = 31%) · ID: ${emp.ssfNumber || "Pending"}`
                    : "Statutory rules apply"}
                </p>
              </div>
            </div>
          </div>

          <p>
            <strong>Probation & Leave Entitlements:</strong> Statutory leave entitlements (Home
            Leave, Sick Leave, Maternity/Paternity, Mourning, and Public Holidays) and 1.5x
            overtime compensation shall be governed strictly in accordance with the Nepal Labour
            Act, 2074 and company HR policy.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-2 gap-8 border-t border-slate-200 pt-6 text-xs text-slate-600">
          <div>
            <p className="font-semibold text-slate-900">For {org.name}</p>
            <p className="mt-8 border-t border-slate-300 pt-1">Authorized HR Signatory</p>
          </div>
          <div>
            <p className="font-semibold text-slate-900">Employee Acceptance</p>
            <p className="mt-8 border-t border-slate-300 pt-1">{emp.fullName}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
