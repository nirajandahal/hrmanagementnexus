import { requireAuth } from "@/modules/auth/rbac";
import { getLeaveManagementData } from "@/modules/leaves/queries";
import { LeavesClient } from "@/components/leaves/leaves-client";
import { formatUtcDateIso } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function LeavesPage() {
  const actor = await requireAuth();
  const data = await getLeaveManagementData(actor);

  const encashmentsList = (data.isAdmin ? data.allEncashments : data.myEncashments).map((e) => ({
    id: e.id,
    employeeName:
      "employee" in e && e.employee && typeof e.employee === "object" && "fullName" in e.employee
        ? String(e.employee.fullName)
        : actor.name,
    leaveTypeName: e.leaveType.name,
    daysEncashed: e.daysEncashed,
    amountMinor: e.amountMinor,
    status: e.status,
  }));

  return (
    <LeavesClient
      currentYear={data.currentYear}
      leaveTypes={data.leaveTypes.map((lt) => ({
        id: lt.id,
        name: lt.name,
        code: lt.code,
        defaultAnnualQuota: lt.defaultAnnualQuota,
        maxAccumulationDays: lt.maxAccumulationDays,
        allowEncashment: lt.allowEncashment,
        color: lt.color,
      }))}
      myBalances={data.myBalances.map((b) => ({
        id: b.id,
        leaveTypeId: b.leaveTypeId,
        allocated: b.allocated,
        carriedForward: b.carriedForward,
        used: b.used,
        encashed: b.encashed,
        remaining: b.remaining,
        leaveType: {
          id: b.leaveType.id,
          name: b.leaveType.name,
          color: b.leaveType.color,
          maxAccumulationDays: b.leaveType.maxAccumulationDays,
        },
      }))}
      myRequests={data.myRequests.map((r) => ({
        id: r.id,
        startDateIso: formatUtcDateIso(r.startDate),
        endDateIso: formatUtcDateIso(r.endDate),
        businessDays: r.businessDays,
        isHalfDay: r.isHalfDay,
        isEmergency: r.isEmergency,
        reason: r.reason,
        status: r.status,
        reviewComment: r.reviewComment,
        leaveType: {
          name: r.leaveType.name,
          color: r.leaveType.color,
        },
        reviewedBy: r.reviewedBy ? { fullName: r.reviewedBy.fullName } : null,
      }))}
      approvalQueue={data.approvalQueue.map((q) => ({
        id: q.id,
        startDateIso: formatUtcDateIso(q.startDate),
        endDateIso: formatUtcDateIso(q.endDate),
        businessDays: q.businessDays,
        isHalfDay: q.isHalfDay,
        isEmergency: q.isEmergency,
        reason: q.reason,
        status: q.status,
        reviewComment: q.reviewComment,
        remainingBalance: q.remainingBalance,
        leaveType: { name: q.leaveType.name },
        employee: {
          fullName: q.employee.fullName,
          employeeCode: q.employee.employeeCode,
          designation: q.employee.designation,
          departmentName: q.employee.department.name,
        },
      }))}
      encashments={encashmentsList}
      publicHolidays={data.publicHolidays.map((h) => ({
        id: h.id,
        name: h.name,
        dateIso: formatUtcDateIso(h.date),
        description: h.description,
      }))}
      calendarLeaves={data.calendarLeaves.map((cl) => ({
        id: cl.id,
        employeeName: cl.employee.fullName,
        employeeCode: cl.employee.employeeCode,
        leaveTypeName: cl.leaveType.name,
        color: cl.leaveType.color,
        startDateIso: formatUtcDateIso(cl.startDate),
        endDateIso: formatUtcDateIso(cl.endDate),
        status: cl.status,
        isHalfDay: cl.isHalfDay,
      }))}
      weeklyHolidayDay={data.weeklyHolidayDay}
      canReviewQueue={data.canReviewQueue}
      isAdmin={data.isAdmin}
    />
  );
}
