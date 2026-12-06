import { EmploymentStatus, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveActiveOrganizationId } from "@/lib/company-context";
import {
  SessionActor,
  canAccessDocument,
  canViewEmployeeSalary,
  canViewEmployeeSensitiveData,
} from "@/modules/auth/rbac";

export interface DirectoryEmployeeRow {
  id: string;
  userId: string;
  employeeCode: string;
  fullName: string;
  email: string;
  designation: string;
  department: { id: string; name: string; code: string };
  manager: { id: string; fullName: string; employeeCode: string } | null;
  managerId: string | null;
  joiningDate: Date;
  status: EmploymentStatus;
  workLocation: string | null;
  role: Role;
  contractCategory: string;
  isVerified: boolean;
  phone: string | null;
  emergencyContact: string | null;
  baseSalaryMinor: number | null;
  currency: string;
  canViewSensitive: boolean;
  canViewSalary: boolean;
}

export async function getDirectoryData(
  actor: SessionActor,
  filters?: {
    search?: string;
    departmentId?: string;
    status?: string;
    scope?: "all" | "team";
  }
) {
  const orgId = await resolveActiveOrganizationId(actor);
  const whereClause: Record<string, unknown> = {
    organizationId: orgId,
  };

  if (filters?.departmentId && filters.departmentId !== "ALL") {
    whereClause.departmentId = filters.departmentId;
  }

  if (filters?.status && filters.status !== "ALL") {
    whereClause.status = filters.status as EmploymentStatus;
  } else if (actor.role !== Role.SUPER_ADMIN) {
    whereClause.status = { not: EmploymentStatus.TERMINATED };
  }

  if (filters?.scope === "team" && actor.role === Role.MANAGER && actor.employeeId) {
    whereClause.OR = [{ managerId: actor.employeeId }, { id: actor.employeeId }];
  }

  if (filters?.search?.trim()) {
    const q = filters.search.trim();
    const searchFilter = [
      { fullName: { contains: q, mode: "insensitive" } },
      { employeeCode: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { designation: { contains: q, mode: "insensitive" } },
    ];
    if (whereClause.OR) {
      whereClause.AND = [{ OR: whereClause.OR }, { OR: searchFilter }];
      delete whereClause.OR;
    } else {
      whereClause.OR = searchFilter;
    }
  }

  const [employees, departments, branches, allManagers] = await Promise.all([
    prisma.employeeProfile.findMany({
      where: whereClause,
      include: {
        department: { select: { id: true, name: true, code: true } },
        manager: { select: { id: true, fullName: true, employeeCode: true } },
        user: { select: { role: true } },
      },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.department.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
      include: { _count: { select: { employees: true } } },
    }),
    prisma.companyBranch.findMany({
      where: { organizationId: orgId },
      orderBy: { name: "asc" },
    }),
    prisma.employeeProfile.findMany({
      where: { organizationId: orgId, status: { not: EmploymentStatus.TERMINATED } },
      select: { id: true, fullName: true, employeeCode: true, designation: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  const rows: DirectoryEmployeeRow[] = employees.map((emp) => {
    const sensitiveAllowed = canViewEmployeeSensitiveData(actor, emp);
    const salaryAllowed = canViewEmployeeSalary(actor, emp.id);

    return {
      id: emp.id,
      userId: emp.userId,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      email: emp.email,
      designation: emp.designation,
      department: emp.department,
      manager: emp.manager,
      managerId: emp.managerId,
      joiningDate: emp.joiningDate,
      status: emp.status,
      workLocation: emp.workLocation,
      role: emp.user.role,
      contractCategory: emp.contractCategory,
      isVerified: emp.isVerified,
      phone: sensitiveAllowed ? emp.phone : null,
      emergencyContact: sensitiveAllowed ? emp.emergencyContact : null,
      baseSalaryMinor: salaryAllowed ? emp.baseSalaryMinor : null,
      currency: emp.currency,
      canViewSensitive: sensitiveAllowed,
      canViewSalary: salaryAllowed,
    };
  });

  return {
    employees: rows,
    departments,
    branches,
    managerOptions: allManagers,
  };
}

export async function getEmployeeDetail(actor: SessionActor, employeeId: string) {
  const emp = await prisma.employeeProfile.findUnique({
    where: { id: employeeId },
    include: {
      department: true,
      branch: true,
      manager: { select: { id: true, fullName: true, employeeCode: true, designation: true } },
      directReports: {
        where: { status: { not: EmploymentStatus.TERMINATED } },
        select: { id: true, fullName: true, employeeCode: true, designation: true, status: true },
        orderBy: { fullName: "asc" },
      },
      user: { select: { id: true, role: true, isActive: true } },
      documents: { orderBy: { createdAt: "desc" } },
      educations: { orderBy: { passedYear: "desc" } },
      experiences: { orderBy: { startDate: "desc" } },
      leaveBalances: {
        where: { year: new Date().getUTCFullYear() },
        include: { leaveType: true },
        orderBy: { leaveType: { name: "asc" } },
      },
      attendanceLogs: {
        orderBy: { date: "desc" },
        take: 14,
      },
    },
  });

  if (!emp) {
    return null;
  }

  if (emp.status === EmploymentStatus.TERMINATED && actor.role !== Role.SUPER_ADMIN) {
    return null;
  }

  const sensitiveAllowed = canViewEmployeeSensitiveData(actor, emp);
  const salaryAllowed = canViewEmployeeSalary(actor, emp.id);
  const docsAllowed = canAccessDocument(actor, emp.id);

  return {
    id: emp.id,
    userId: emp.userId,
    organizationId: emp.organizationId,
    employeeCode: emp.employeeCode,
    fullName: emp.fullName,
    email: emp.email,
    designation: emp.designation,
    departmentId: emp.departmentId,
    department: emp.department,
    branchId: emp.branchId,
    branch: emp.branch,
    managerId: emp.managerId,
    manager: emp.manager,
    directReports: emp.directReports,
    joiningDate: emp.joiningDate,
    status: emp.status,
    workLocation: emp.workLocation,
    role: emp.user.role,
    contractCategory: emp.contractCategory,
    probationEndDate: emp.probationEndDate,
    contractEndDate: emp.contractEndDate,
    noticePeriodDays: emp.noticePeriodDays,
    workingHoursPerDay: emp.workingHoursPerDay,
    isVerified: emp.isVerified,
    phone: sensitiveAllowed ? emp.phone : null,
    emergencyContact: sensitiveAllowed ? emp.emergencyContact : null,
    emergencyContactRelation: sensitiveAllowed ? emp.emergencyContactRelation : null,
    dateOfBirth: sensitiveAllowed ? emp.dateOfBirth : null,
    gender: sensitiveAllowed ? emp.gender : null,
    maritalStatus: sensitiveAllowed ? emp.maritalStatus : null,
    citizenshipNumber: sensitiveAllowed ? emp.citizenshipNumber : null,
    citizenshipIssuedDistrict: sensitiveAllowed ? emp.citizenshipIssuedDistrict : null,
    panNumber: sensitiveAllowed ? emp.panNumber : null,
    currentAddress: sensitiveAllowed ? emp.currentAddress : null,
    permanentAddress: sensitiveAllowed ? emp.permanentAddress : null,
    bankName: salaryAllowed ? emp.bankName : null,
    bankBranch: salaryAllowed ? emp.bankBranch : null,
    bankAccountNumber: salaryAllowed ? emp.bankAccountNumber : null,
    ssfNumber: salaryAllowed ? emp.ssfNumber : null,
    ssfEnrolled: emp.ssfEnrolled,
    baseSalaryMinor: salaryAllowed ? emp.baseSalaryMinor : null,
    currency: emp.currency,
    documents: docsAllowed ? emp.documents : [],
    educations: sensitiveAllowed ? emp.educations : [],
    experiences: sensitiveAllowed ? emp.experiences : [],
    leaveBalances: sensitiveAllowed ? emp.leaveBalances : [],
    attendanceLogs: sensitiveAllowed ? emp.attendanceLogs : [],
    permissions: {
      canEditFullProfile: actor.role === Role.SUPER_ADMIN,
      canEditOwnContact: actor.employeeId === emp.id,
      canViewSensitive: sensitiveAllowed,
      canViewSalary: salaryAllowed,
      canViewDocuments: docsAllowed,
      canUploadDocuments: actor.role === Role.SUPER_ADMIN,
    },
  };
}
