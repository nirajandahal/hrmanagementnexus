import { requireAuth } from "@/modules/auth/rbac";
import { getDirectoryData } from "@/modules/employees/queries";
import { DirectoryClient } from "@/components/employees/directory-client";

export const dynamic = "force-dynamic";

export default async function EmployeesPage() {
  const actor = await requireAuth();
  const data = await getDirectoryData(actor);

  return (
    <DirectoryClient
      employees={data.employees}
      departments={data.departments.map((d) => ({ id: d.id, name: d.name, code: d.code }))}
      managerOptions={data.managerOptions}
      actorRole={actor.role}
      actorEmployeeId={actor.employeeId}
    />
  );
}
