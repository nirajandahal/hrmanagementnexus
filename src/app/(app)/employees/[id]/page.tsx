import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CreditCard,
  IdCard,
  Mail,
  MapPin,
  Phone,
  Printer,
  Shield,
  Wallet,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/modules/auth/rbac";
import { getEmployeeDetail } from "@/modules/employees/queries";
import { formatCurrencyMinor, formatMinutesToHours, getInitials } from "@/lib/utils";
import { formatDisplayDate, formatDisplayTime, formatUtcDateIso } from "@/lib/date";
import {
  AttendanceStatusBadge,
  EmploymentStatusBadge,
  RoleBadge,
} from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { DocumentVault } from "@/components/employees/document-vault";
import { EditEmployeeForm } from "@/components/employees/edit-employee-form";
import { EducationExperienceSection } from "@/components/employees/education-experience-section";

export const dynamic = "force-dynamic";

export default async function EmployeeDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const actor = await requireAuth();
  const employee = await getEmployeeDetail(actor, params.id);

  if (!employee) {
    notFound();
  }

  const [departments, managers] = await Promise.all([
    prisma.department.findMany({
      where: { organizationId: employee.organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.employeeProfile.findMany({
      where: { organizationId: employee.organizationId, status: { not: "TERMINATED" } },
      select: { id: true, fullName: true, employeeCode: true },
      orderBy: { fullName: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/employees">
            <ArrowLeft className="h-4 w-4" />
            Back to Directory
          </Link>
        </Button>
        {(employee.permissions.canEditFullProfile || employee.permissions.canEditOwnContact) && (
          <Button variant="outline" size="sm" asChild>
            <Link href={`/print/employment-letter/${employee.id}`}>
              <Printer className="h-4 w-4" />
              Print Employment Agreement
            </Link>
          </Button>
        )}
      </div>

      {/* Profile Header Card */}
      <Card className="border-slate-200">
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-lg font-bold text-blue-700">
              {getInitials(employee.fullName)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-900">{employee.fullName}</h1>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
                  {employee.employeeCode}
                </span>
                {employee.isVerified && <Badge variant="success">Verified</Badge>}
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {employee.designation} · {employee.department.name} ·{" "}
                {employee.contractCategory.replace("_", " ")}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <EmploymentStatusBadge status={employee.status} />
                <RoleBadge role={employee.role} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs sm:border-t-0 sm:pt-0 sm:text-right">
            <div>
              <p className="text-slate-400">Joining Date</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {formatDisplayDate(employee.joiningDate)}
              </p>
            </div>
            <div>
              <p className="text-slate-400">Notice / Location</p>
              <p className="mt-0.5 font-semibold text-slate-800">
                {employee.noticePeriodDays}d · {employee.workLocation || "Headquarters"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview" className="w-full">
        <TabsList>
          <TabsTrigger value="overview">Overview & Details</TabsTrigger>
          {employee.permissions.canViewSensitive && (
            <TabsTrigger value="background">Education & Experience</TabsTrigger>
          )}
          {employee.permissions.canViewDocuments && (
            <TabsTrigger value="documents">
              Document Vault ({employee.documents.length})
            </TabsTrigger>
          )}
          {employee.permissions.canViewSensitive && (
            <TabsTrigger value="leave">Leave & Attendance</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Employment & Identification</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center gap-3 text-slate-700">
                  <Mail className="h-4 w-4 text-slate-400" />
                  <span>{employee.email}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-700">
                  <Building2 className="h-4 w-4 text-slate-400" />
                  <span>
                    {employee.department.name} ({employee.department.code})
                    {employee.branch ? ` · ${employee.branch.name}` : ""}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-slate-700">
                  <Briefcase className="h-4 w-4 text-slate-400" />
                  <span>
                    Manager:{" "}
                    {employee.manager ? (
                      <Link
                        href={`/employees/${employee.manager.id}`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {employee.manager.fullName}
                      </Link>
                    ) : (
                      "Executive Leadership"
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-slate-700">
                  <MapPin className="h-4 w-4 text-slate-400" />
                  <span>{employee.workLocation || "Headquarters"}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-700">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  <span>Joined {formatDisplayDate(employee.joiningDate)}</span>
                </div>
                {employee.permissions.canViewSensitive && (
                  <div className="flex items-start gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <IdCard className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div className="space-y-1">
                      <p>
                        Citizenship:{" "}
                        <strong>{employee.citizenshipNumber || "Not recorded"}</strong>{" "}
                        {employee.citizenshipIssuedDistrict
                          ? `(${employee.citizenshipIssuedDistrict})`
                          : ""}
                      </p>
                      <p>
                        PAN: <strong>{employee.panNumber || "Not recorded"}</strong> · Marital:{" "}
                        <strong>{employee.maritalStatus || "SINGLE"}</strong>
                      </p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Contact, Banking & SSF</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {employee.permissions.canViewSensitive ? (
                  <>
                    <div className="flex items-center gap-3 text-slate-700">
                      <Phone className="h-4 w-4 text-slate-400" />
                      <span>{employee.phone || "No phone listed"}</span>
                    </div>
                    <div className="flex items-start gap-3 text-slate-700">
                      <Shield className="mt-0.5 h-4 w-4 text-slate-400" />
                      <div>
                        <p className="text-xs text-slate-400">Emergency Contact</p>
                        <p>
                          {employee.emergencyContact || "Not provided"}
                          {employee.emergencyContactRelation
                            ? ` (${employee.emergencyContactRelation})`
                            : ""}
                        </p>
                      </div>
                    </div>
                    {employee.permissions.canViewSalary && (
                      <>
                        <div className="flex items-start gap-3 border-t border-slate-100 pt-3 text-xs text-slate-700">
                          <CreditCard className="mt-0.5 h-4 w-4 text-slate-400" />
                          <div>
                            <p className="text-slate-400">Bank & SSF Details</p>
                            <p className="mt-0.5 font-medium">
                              {employee.bankName || "Bank pending"}{" "}
                              {employee.bankAccountNumber
                                ? `· Acct: ${employee.bankAccountNumber}`
                                : ""}
                            </p>
                            <p className="mt-0.5 text-slate-600">
                              SSF ID: <strong>{employee.ssfNumber || "Not enrolled"}</strong>{" "}
                              {employee.ssfEnrolled ? "(11% Emp + 20% Er)" : ""}
                            </p>
                          </div>
                        </div>
                        {employee.baseSalaryMinor !== null && (
                          <div className="flex items-start gap-3 border-t border-slate-100 pt-3 text-slate-700">
                            <Wallet className="mt-0.5 h-4 w-4 text-slate-400" />
                            <div>
                              <p className="text-xs text-slate-400">Base Package Metadata</p>
                              <p className="font-semibold text-slate-900">
                                {formatCurrencyMinor(employee.baseSalaryMinor, employee.currency)}{" "}
                                <span className="text-xs font-normal text-slate-400">
                                  ({employee.baseSalaryMinor.toLocaleString()} minor units)
                                </span>
                              </p>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    Contact, banking, SSF, and compensation fields are restricted based on RBAC permissions.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {(employee.permissions.canEditFullProfile ||
            employee.permissions.canEditOwnContact) && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">
                  {employee.permissions.canEditFullProfile
                    ? "Edit Employee Record (HR Admin)"
                    : "Update Personal Contact Details"}
                </CardTitle>
                <CardDescription>
                  {employee.permissions.canEditFullProfile
                    ? "Update personal, identification, contract, banking, SSF, and compensation fields."
                    : "You can keep your phone, address, and emergency contact details up to date."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <EditEmployeeForm
                  employee={{
                    id: employee.id,
                    employeeCode: employee.employeeCode,
                    fullName: employee.fullName,
                    email: employee.email,
                    role: employee.role,
                    phone: employee.phone,
                    emergencyContact: employee.emergencyContact,
                    emergencyContactRelation: employee.emergencyContactRelation,
                    departmentId: employee.departmentId,
                    designation: employee.designation,
                    managerId: employee.managerId,
                    joiningDateIso: formatUtcDateIso(employee.joiningDate),
                    status: employee.status,
                    workLocation: employee.workLocation,
                    baseSalaryMinor: employee.baseSalaryMinor,
                    currency: employee.currency,
                    dateOfBirthIso: employee.dateOfBirth
                      ? formatUtcDateIso(employee.dateOfBirth)
                      : "",
                    gender: employee.gender,
                    maritalStatus: employee.maritalStatus,
                    citizenshipNumber: employee.citizenshipNumber,
                    citizenshipIssuedDistrict: employee.citizenshipIssuedDistrict,
                    panNumber: employee.panNumber,
                    currentAddress: employee.currentAddress,
                    permanentAddress: employee.permanentAddress,
                    contractCategory: employee.contractCategory,
                    noticePeriodDays: employee.noticePeriodDays,
                    workingHoursPerDay: employee.workingHoursPerDay,
                    bankName: employee.bankName,
                    bankBranch: employee.bankBranch,
                    bankAccountNumber: employee.bankAccountNumber,
                    ssfNumber: employee.ssfNumber,
                    ssfEnrolled: employee.ssfEnrolled,
                  }}
                  departments={departments}
                  managers={managers}
                  canEditFull={employee.permissions.canEditFullProfile}
                  canEditOwnContact={employee.permissions.canEditOwnContact}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {employee.permissions.canViewSensitive && (
          <TabsContent value="background">
            <EducationExperienceSection
              employeeId={employee.id}
              canEdit={
                employee.permissions.canEditFullProfile ||
                employee.permissions.canEditOwnContact
              }
              educations={employee.educations}
              experiences={employee.experiences.map((ex) => ({
                id: ex.id,
                companyName: ex.companyName,
                jobTitle: ex.jobTitle,
                startDateIso: formatUtcDateIso(ex.startDate),
                endDateIso: ex.endDate ? formatUtcDateIso(ex.endDate) : null,
                responsibilities: ex.responsibilities,
              }))}
            />
          </TabsContent>
        )}

        {employee.permissions.canViewDocuments && (
          <TabsContent value="documents">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Document Vault</CardTitle>
                <CardDescription>
                  Confidential HR records, citizenship IDs, offer letters, contracts, and certificates.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DocumentVault
                  employeeId={employee.id}
                  canUpload={employee.permissions.canUploadDocuments}
                  documents={employee.documents.map((d) => ({
                    id: d.id,
                    title: d.title,
                    category: d.category,
                    fileName: d.fileName,
                    mimeType: d.mimeType,
                    sizeBytes: d.sizeBytes,
                    createdAt: d.createdAt.toISOString(),
                  }))}
                />
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {employee.permissions.canViewSensitive && (
          <TabsContent value="leave" className="grid gap-6 lg:grid-cols-2">
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Annual Leave Balances</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {employee.leaveBalances.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5 text-sm"
                  >
                    <span className="font-medium text-slate-800">{b.leaveType.name}</span>
                    <span className="text-slate-600">
                      <strong className="text-slate-900">{b.remaining}</strong> remaining ·{" "}
                      {b.used} used / {b.allocated}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Recent Attendance Logs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {employee.attendanceLogs.length === 0 ? (
                  <p className="text-sm text-slate-500">No attendance logs yet.</p>
                ) : (
                  employee.attendanceLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-medium text-slate-800">{formatDisplayDate(log.date)}</p>
                        <p className="text-slate-500">
                          {log.clockIn ? formatDisplayTime(log.clockIn) : "—"} –{" "}
                          {log.clockOut ? formatDisplayTime(log.clockOut) : "—"} (
                          {formatMinutesToHours(log.totalMinutes)})
                        </p>
                      </div>
                      <AttendanceStatusBadge status={log.status} />
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
