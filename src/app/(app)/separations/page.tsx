import { requireAuth } from "@/modules/auth/rbac";
import { getSeparationsWorkspaceData } from "@/modules/separations/queries";
import { SeparationsClient } from "@/components/separations/separations-client";
import { formatUtcDateIso } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function SeparationsPage() {
  const actor = await requireAuth();
  const data = await getSeparationsWorkspaceData(actor);

  return (
    <SeparationsClient
      actorRole={data.actorRole}
      employees={data.employees}
      separations={data.separations.map((s) => ({
        id: s.id,
        employeeName: s.employee.fullName,
        employeeCode: s.employee.employeeCode,
        departmentName: s.employee.department.name,
        currency: s.employee.currency,
        separationType: s.separationType,
        reason: s.reason,
        legalGroundsDocumentation: s.legalGroundsDocumentation,
        requestedLastWorkingDateIso: formatUtcDateIso(s.requestedLastWorkingDate),
        settlementDueDateIso: s.settlementDueDate ? formatUtcDateIso(s.settlementDueDate) : null,
        requiredNoticeDays: s.requiredNoticeDays,
        noticeServedDays: s.noticeServedDays,
        status: s.status,
        handoverCompleted: s.handoverCompleted,
        assetCleared: s.assetCleared,
        outstandingLoanMinor: s.outstandingLoanMinor,
        unusedLeaveDays: s.unusedLeaveDays,
        unusedLeaveEncashmentMinor: s.unusedLeaveEncashmentMinor,
        finalSalaryMinor: s.finalSalaryMinor,
        gratuitySsfReconcileMinor: s.gratuitySsfReconcileMinor,
        netSettlementMinor: s.netSettlementMinor,
        experienceLetterIssued: s.experienceLetterIssued,
      }))}
    />
  );
}
