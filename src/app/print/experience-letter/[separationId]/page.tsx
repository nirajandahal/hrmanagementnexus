import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, requireAuth } from "@/modules/auth/rbac";
import { formatDisplayDate } from "@/lib/date";
import { PrintToolbar } from "@/components/print/print-button";

export const dynamic = "force-dynamic";

export default async function PrintableExperienceLetterPage({
  params,
}: {
  params: { separationId: string };
}) {
  const actor = await requireAuth();

  const separation = await prisma.separationRequest.findUnique({
    where: { id: params.separationId },
    include: {
      employee: {
        include: {
          organization: true,
          department: true,
        },
      },
    },
  });

  if (!separation) {
    notFound();
  }

  if (actor.role !== Role.SUPER_ADMIN && actor.employeeId !== separation.employeeId) {
    throw new ForbiddenError("You are not authorized to view this experience letter.");
  }

  const emp = separation.employee;
  const org = emp.organization;
  const lastDay = separation.approvedLastWorkingDate ?? separation.requestedLastWorkingDate;

  return (
    <div className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-10 shadow-sm print:border-0 print:p-6 print:shadow-none">
        <PrintToolbar
          backHref="/separations"
          title={`Experience Certificate · ${emp.employeeCode}`}
        />

        <div className="border-b-2 border-slate-900 pb-4">
          <h1 className="text-2xl font-bold text-slate-900">{org.name}</h1>
          <p className="mt-1 text-xs text-slate-600">
            {org.address || "Kathmandu, Nepal"}
            {org.registrationNumber ? ` · Reg No: ${org.registrationNumber}` : ""}
            {org.panVatNumber ? ` · PAN/VAT: ${org.panVatNumber}` : ""}
          </p>
        </div>

        <div className="mt-6 flex justify-between text-xs text-slate-600">
          <span>Ref: EXP/{emp.employeeCode}/{new Date().getUTCFullYear()}</span>
          <span>Date: {formatDisplayDate(new Date())}</span>
        </div>

        <h2 className="mt-8 text-center text-lg font-bold uppercase tracking-wider text-slate-900 underline underline-offset-4">
          To Whom It May Concern
        </h2>

        <div className="mt-6 space-y-4 text-sm leading-7 text-slate-800">
          <p>
            This is to certify that <strong>{emp.fullName}</strong> (Employee ID:{" "}
            <strong>{emp.employeeCode}</strong>
            {emp.citizenshipNumber ? `, Citizenship No: ${emp.citizenshipNumber}` : ""}) was
            employed with <strong>{org.name}</strong> from{" "}
            <strong>{formatDisplayDate(emp.joiningDate)}</strong> to{" "}
            <strong>{formatDisplayDate(lastDay)}</strong>.
          </p>

          <p>
            At the time of separation ({separation.separationType.replaceAll("_", " ").toLowerCase()}
            ), {emp.fullName} held the position of <strong>{emp.designation}</strong> in the{" "}
            <strong>{emp.department.name}</strong> department.
          </p>

          <p>
            During their tenure with us, we found {emp.fullName} to be diligent, professional, and
            committed to their responsibilities. All handover formalities and statutory clearances
            under the Labour Act, 2074 have been verified
            {separation.status === "SETTLED" ? " and final settlement has been completed." : "."}
          </p>

          <p>We wish them every success in their future endeavors.</p>
        </div>

        <div className="mt-14 flex items-end justify-between border-t border-slate-200 pt-6 text-xs text-slate-600">
          <div>
            <p className="font-semibold text-slate-900">Authorized Signatory</p>
            <p>People & HR Operations</p>
            <p>{org.name}</p>
          </div>
          <div className="text-right">
            <p className="italic text-slate-400">Company Seal</p>
          </div>
        </div>
      </div>
    </div>
  );
}
