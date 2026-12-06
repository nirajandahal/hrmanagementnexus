import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { requireAuth } from "@/modules/auth/rbac";
import { getOrganizationWorkspaceData } from "@/modules/organization/queries";
import { OrganizationClient } from "@/components/organization/organization-client";

export const dynamic = "force-dynamic";

export default async function OrganizationPage() {
  const actor = await requireAuth();
  if (actor.role !== Role.SUPER_ADMIN) {
    redirect("/dashboard");
  }

  const data = await getOrganizationWorkspaceData(actor);
  if (!data.activeCompany) {
    redirect("/dashboard");
  }

  return (
    <OrganizationClient
      groupName={data.group?.name || "Business Group"}
      activeOrgId={data.activeOrgId}
      companies={data.allCompanies.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        panVatNumber: c.panVatNumber,
        ssfEmployerNumber: c.ssfEmployerNumber,
        currency: c.currency,
        employeeCount: c._count.employees,
        branchCount: c._count.branches,
        departmentCount: c._count.departments,
        isPrimary: c.isPrimary,
      }))}
      activeCompany={{
        id: data.activeCompany.id,
        name: data.activeCompany.name,
        panVatNumber: data.activeCompany.panVatNumber,
        ssfEmployerNumber: data.activeCompany.ssfEmployerNumber,
        registrationNumber: data.activeCompany.registrationNumber,
        address: data.activeCompany.address,
        phone: data.activeCompany.phone,
        email: data.activeCompany.email,
        currency: data.activeCompany.currency,
        weeklyHolidayDay: data.activeCompany.weeklyHolidayDay,
        employeeSsfPercent: data.activeCompany.employeeSsfPercent,
        employerSsfPercent: data.activeCompany.employerSsfPercent,
        branches: data.activeCompany.branches,
        departments: data.activeCompany.departments.map((d) => ({
          id: d.id,
          name: d.name,
          code: d.code,
          employeeCount: d._count.employees,
        })),
        designations: data.activeCompany.designations.map((d) => ({
          id: d.id,
          title: d.title,
          code: d.code,
          level: d.level,
          employeeCount: d._count.employees,
        })),
      }}
    />
  );
}
