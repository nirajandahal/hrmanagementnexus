import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { requireAuth } from "@/modules/auth/rbac";
import { getPoliciesAndHolidaysData } from "@/modules/holidays/queries";
import { PoliciesClient } from "@/components/holidays/policies-client";
import { formatUtcDateIso } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function PoliciesPage() {
  const actor = await requireAuth();
  if (actor.role !== Role.SUPER_ADMIN) {
    redirect("/dashboard");
  }

  const data = await getPoliciesAndHolidaysData(actor);

  return (
    <PoliciesClient
      holidays={data.holidays.map((h) => ({
        id: h.id,
        name: h.name,
        dateIso: formatUtcDateIso(h.date),
        description: h.description,
        isRecurring: h.isRecurring,
      }))}
      leaveTypes={data.leaveTypes.map((lt) => ({
        id: lt.id,
        name: lt.name,
        code: lt.code,
        description: lt.description,
        defaultAnnualQuota: lt.defaultAnnualQuota,
        isPaid: lt.isPaid,
        isActive: lt.isActive,
        color: lt.color,
      }))}
      departments={data.departments.map((d) => ({
        id: d.id,
        name: d.name,
        code: d.code,
        description: d.description,
        employeeCount: d._count.employees,
      }))}
    />
  );
}
