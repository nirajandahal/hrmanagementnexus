import { requireAuth } from "@/modules/auth/rbac";
import { getPerformanceWorkspaceData } from "@/modules/performance/queries";
import { PerformanceClient } from "@/components/performance/performance-client";
import { formatUtcDateIso } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function PerformancePage() {
  const actor = await requireAuth();
  const data = await getPerformanceWorkspaceData(actor);

  return (
    <PerformanceClient
      cycles={data.cycles.map((c) => ({
        id: c.id,
        title: c.title,
        startDateIso: formatUtcDateIso(c.startDate),
        endDateIso: formatUtcDateIso(c.endDate),
        status: c.status,
      }))}
      employees={data.employees.map((e) => ({
        id: e.id,
        fullName: e.fullName,
        employeeCode: e.employeeCode,
        designation: e.designation,
      }))}
      goals={data.goals.map((g) => ({
        id: g.id,
        title: g.title,
        description: g.description,
        weightagePercent: g.weightagePercent,
        targetMetric: g.targetMetric,
        selfScore: g.selfScore,
        managerScore: g.managerScore,
        status: g.status,
        cycleTitle: g.cycle.title,
        employeeName: g.employee.fullName,
      }))}
      appraisals={data.appraisals.map((a) => ({
        id: a.id,
        cycleId: a.cycleId,
        employeeId: a.employeeId,
        employeeName: a.employee.fullName,
        employeeCode: a.employee.employeeCode,
        designation: a.employee.designation,
        cycleTitle: a.cycle.title,
        stage: a.stage,
        selfRating: a.selfRating,
        managerRating: a.managerRating,
        finalRating: a.finalRating,
        recommendedIncrementPercent: a.recommendedIncrementPercent,
        recommendedPromotionTitle: a.recommendedPromotionTitle,
        trainingRecommendations: a.trainingRecommendations,
      }))}
      actorEmployeeId={actor.employeeId}
      canManageCycles={data.canManageCycles}
      canReviewTeam={data.canReviewTeam}
    />
  );
}
