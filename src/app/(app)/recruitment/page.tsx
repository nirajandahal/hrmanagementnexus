import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { requireAuth } from "@/modules/auth/rbac";
import { getRecruitmentWorkspaceData } from "@/modules/recruitment/queries";
import { RecruitmentClient } from "@/components/recruitment/recruitment-client";

export const dynamic = "force-dynamic";

export default async function RecruitmentPage() {
  const actor = await requireAuth();
  if (actor.role !== Role.SUPER_ADMIN && actor.role !== Role.MANAGER) {
    redirect("/dashboard");
  }

  const data = await getRecruitmentWorkspaceData(actor);

  return (
    <RecruitmentClient
      departments={data.departments.map((d) => ({ id: d.id, name: d.name }))}
      manpowerRequests={data.manpowerRequests.map((m) => ({
        id: m.id,
        designationTitle: m.designationTitle,
        headcount: m.headcount,
        employmentCategory: m.employmentCategory,
        justification: m.justification,
        status: m.status,
        departmentName: m.department.name,
        requestedByName: m.requestedBy.fullName,
      }))}
      vacancies={data.vacancies.map((v) => ({
        id: v.id,
        title: v.title,
        code: v.code,
        departmentName: v.department.name,
        employmentCategory: v.employmentCategory,
        probationMonths: v.probationMonths,
        noticePeriodDays: v.noticePeriodDays,
        workingHoursDesc: v.workingHoursDesc,
        status: v.status,
        applications: v.applications.map((a) => ({
          id: a.id,
          fullName: a.fullName,
          email: a.email,
          phone: a.phone,
          stage: a.stage,
          evaluationScore: a.evaluationScore,
          convertedEmployeeId: a.convertedEmployeeId,
        })),
      }))}
      canApproveHr={data.canApproveHr}
    />
  );
}
