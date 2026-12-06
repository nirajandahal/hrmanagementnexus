import { requireAuth } from "@/modules/auth/rbac";
import { getEssWorkspaceData } from "@/modules/ess/queries";
import { EssClient } from "@/components/ess/ess-client";

export const dynamic = "force-dynamic";

export default async function EssPage() {
  const actor = await requireAuth();
  const data = await getEssWorkspaceData(actor);

  return (
    <EssClient
      currentYear={data.currentYear}
      currency={data.employee?.currency || "NPR"}
      employeeId={actor.employeeId}
      ssfNumber={data.employee?.ssfNumber ?? null}
      panNumber={data.employee?.panNumber ?? null}
      annualSummary={data.annualSummary}
      payslips={data.myPayslips.map((p) => ({
        id: p.id,
        year: p.year,
        month: p.month,
        basicSalaryMinor: p.basicSalaryMinor,
        allowancesMinor: p.allowancesMinor,
        overtimePayMinor: p.overtimePayMinor,
        grossSalaryMinor: p.grossSalaryMinor,
        employeePfMinor: p.employeePfMinor,
        employeeSstMinor: p.employeeSstMinor,
        employeeSsfMinor: p.employeeSsfMinor,
        employerPfMinor: p.employerPfMinor,
        employerGratuityMinor: p.employerGratuityMinor,
        employerInsuranceMinor: p.employerInsuranceMinor,
        employerSsfMinor: p.employerSsfMinor,
        incomeTaxMinor: p.incomeTaxMinor,
        netSalaryMinor: p.netSalaryMinor,
        runStatus: p.payrollRun.status,
      }))}
      notices={data.notices.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        category: n.category,
        isPinned: n.isPinned,
        publisherName: n.publishedBy.fullName,
        createdAtIso: n.createdAt.toISOString(),
      }))}
      myRequests={data.myHrRequests.map((r) => ({
        id: r.id,
        type: r.type,
        subject: r.subject,
        details: r.details,
        requestedAmountMinor: r.requestedAmountMinor,
        status: r.status,
        reviewComment: r.reviewComment,
        createdAtIso: r.createdAt.toISOString(),
      }))}
      teamRequests={data.teamHrRequests.map((r) => ({
        id: r.id,
        employeeName: r.employee.fullName,
        employeeCode: r.employee.employeeCode,
        type: r.type,
        subject: r.subject,
        details: r.details,
        requestedAmountMinor: r.requestedAmountMinor,
        status: r.status,
      }))}
      documents={data.myDocuments.map((d) => ({
        id: d.id,
        title: d.title,
        fileName: d.fileName,
        category: d.category,
      }))}
      canPublishNotices={data.canPublishNotices}
      canReviewHrRequests={data.canReviewHrRequests}
    />
  );
}
