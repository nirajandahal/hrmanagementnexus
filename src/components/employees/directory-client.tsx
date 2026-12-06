"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Role } from "@prisma/client";
import {
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  Search,
  Shield,
  UserCheck,
} from "lucide-react";
import { DirectoryEmployeeRow } from "@/modules/employees/queries";
import { formatCurrencyMinor, getInitials } from "@/lib/utils";
import { formatDisplayDate } from "@/lib/date";
import { EmploymentStatusBadge, RoleBadge } from "@/components/status-badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { AddEmployeeModal } from "./add-employee-modal";

interface DirectoryClientProps {
  employees: DirectoryEmployeeRow[];
  departments: Array<{ id: string; name: string; code: string }>;
  managerOptions: Array<{ id: string; fullName: string; employeeCode: string }>;
  actorRole: Role;
  actorEmployeeId: string | null;
}

export function DirectoryClient({
  employees,
  departments,
  managerOptions,
  actorRole,
  actorEmployeeId,
}: DirectoryClientProps) {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [teamOnly, setTeamOnly] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<DirectoryEmployeeRow | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((emp) => {
      if (departmentFilter !== "ALL" && emp.department.id !== departmentFilter) return false;
      if (statusFilter !== "ALL" && emp.status !== statusFilter) return false;
      if (teamOnly && actorEmployeeId) {
        if (emp.managerId !== actorEmployeeId && emp.id !== actorEmployeeId) return false;
      }
      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q) ||
        emp.department.name.toLowerCase().includes(q)
      );
    });
  }, [employees, search, departmentFilter, statusFilter, teamOnly, actorEmployeeId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Employee Directory</h1>
          <p className="mt-1 text-sm text-slate-500">
            Searchable organizational roster with role-scoped contact, compensation, and document access.
          </p>
        </div>
        {actorRole === Role.SUPER_ADMIN && (
          <AddEmployeeModal departments={departments} managers={managerOptions} />
        )}
      </div>

      {/* Filters */}
      <Card className="border-slate-200">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search by name, code, email, or title..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="All Departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Departments</SelectItem>
                {departments.map((dept) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="ON_LEAVE">On Leave</SelectItem>
                {actorRole === Role.SUPER_ADMIN && (
                  <SelectItem value="TERMINATED">Terminated</SelectItem>
                )}
              </SelectContent>
            </Select>

            {actorRole === Role.MANAGER && (
              <Button
                type="button"
                variant={teamOnly ? "default" : "outline"}
                onClick={() => setTeamOnly((v) => !v)}
              >
                <UserCheck className="h-4 w-4" />
                My Direct Reports
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card className="border-slate-200 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Department & Role</TableHead>
              <TableHead>Reporting Manager</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-500">
                  No employees match your current filters.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((emp) => (
                <TableRow
                  key={emp.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedEmployee(emp)}
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                        {getInitials(emp.fullName)}
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{emp.fullName}</p>
                        <p className="text-xs text-slate-500">{emp.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-slate-600">
                    {emp.employeeCode}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-800">{emp.designation}</p>
                    <p className="text-xs text-slate-500">{emp.department.name}</p>
                  </TableCell>
                  <TableCell className="text-sm text-slate-600">
                    {emp.manager ? emp.manager.fullName : "—"}
                  </TableCell>
                  <TableCell>
                    <EmploymentStatusBadge status={emp.status} />
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedEmployee(emp)}
                      >
                        Quick View
                      </Button>
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/employees/${emp.id}`}>Profile</Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Slide-Over Quick Profile Drawer */}
      <Sheet
        open={Boolean(selectedEmployee)}
        onOpenChange={(open) => {
          if (!open) setSelectedEmployee(null);
        }}
      >
        <SheetContent>
          {selectedEmployee && (
            <>
              <SheetHeader>
                <div className="flex items-center gap-3 pr-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                    {getInitials(selectedEmployee.fullName)}
                  </div>
                  <div>
                    <SheetTitle>{selectedEmployee.fullName}</SheetTitle>
                    <SheetDescription>
                      {selectedEmployee.designation} · {selectedEmployee.employeeCode}
                    </SheetDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <EmploymentStatusBadge status={selectedEmployee.status} />
                  <RoleBadge role={selectedEmployee.role} />
                </div>
              </SheetHeader>

              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Work Information
                  </h4>
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm">
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Mail className="h-4 w-4 text-slate-400" />
                      <span>{selectedEmployee.email}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Building2 className="h-4 w-4 text-slate-400" />
                      <span>{selectedEmployee.department.name}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Briefcase className="h-4 w-4 text-slate-400" />
                      <span>
                        Reports to: {selectedEmployee.manager?.fullName ?? "Executive Leadership"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <MapPin className="h-4 w-4 text-slate-400" />
                      <span>{selectedEmployee.workLocation || "Headquarters"}</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-700">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      <span>Joined {formatDisplayDate(selectedEmployee.joiningDate)}</span>
                    </div>
                  </div>
                </div>

                {selectedEmployee.canViewSensitive ? (
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Private Contact & Metadata
                    </h4>
                    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                      <div className="flex items-center gap-2.5 text-slate-700">
                        <Phone className="h-4 w-4 text-slate-400" />
                        <span>{selectedEmployee.phone || "Not provided"}</span>
                      </div>
                      <div className="flex items-start gap-2.5 text-slate-700">
                        <Shield className="mt-0.5 h-4 w-4 text-slate-400" />
                        <div>
                          <p className="text-xs text-slate-400">Emergency Contact</p>
                          <p>{selectedEmployee.emergencyContact || "Not provided"}</p>
                        </div>
                      </div>
                      {selectedEmployee.canViewSalary &&
                        selectedEmployee.baseSalaryMinor !== null && (
                          <div className="border-t border-slate-100 pt-2.5">
                            <p className="text-xs text-slate-400">Base Salary (Annual Metadata)</p>
                            <p className="mt-0.5 font-semibold text-slate-900">
                              {formatCurrencyMinor(
                                selectedEmployee.baseSalaryMinor,
                                selectedEmployee.currency
                              )}
                            </p>
                          </div>
                        )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
                    Private contact details, emergency contacts, compensation, and documents are
                    restricted to HR Administrators, direct managers, and the profile owner.
                  </div>
                )}
              </div>

              <div className="border-t border-slate-200 p-4">
                <Button className="w-full" asChild>
                  <Link href={`/employees/${selectedEmployee.id}`}>
                    Open Full Profile & Document Vault
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
