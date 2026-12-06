"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Building2, CalendarPlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDisplayDate } from "@/lib/date";
import {
  createLeaveTypeAction,
  createPublicHolidayAction,
  deletePublicHolidayAction,
  updateLeaveTypePolicyAction,
} from "@/modules/holidays/actions";
import { createDepartmentAction } from "@/modules/employees/actions";

interface PoliciesClientProps {
  holidays: Array<{
    id: string;
    name: string;
    dateIso: string;
    description: string | null;
    isRecurring: boolean;
  }>;
  leaveTypes: Array<{
    id: string;
    name: string;
    code: string;
    description: string | null;
    defaultAnnualQuota: number;
    isPaid: boolean;
    isActive: boolean;
    color: string;
  }>;
  departments: Array<{
    id: string;
    name: string;
    code: string;
    description: string | null;
    employeeCount: number;
  }>;
}

export function PoliciesClient({ holidays, leaveTypes, departments }: PoliciesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Holiday form state
  const [holidayName, setHolidayName] = useState("");
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayDesc, setHolidayDesc] = useState("");

  // Leave type form state
  const [ltName, setLtName] = useState("");
  const [ltCode, setLtCode] = useState("");
  const [ltQuota, setLtQuota] = useState("10");
  const [ltDesc, setLtDesc] = useState("");

  // Department form state
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptDesc, setDeptDesc] = useState("");

  function handleAddHoliday(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    startTransition(async () => {
      const res = await createPublicHolidayAction({
        name: holidayName,
        date: holidayDate,
        description: holidayDesc,
        isRecurring: false,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setHolidayName("");
      setHolidayDate("");
      setHolidayDesc("");
      setMessage("Public holiday added.");
      router.refresh();
    });
  }

  function handleDeleteHoliday(id: string) {
    setError("");
    setMessage("");
    startTransition(async () => {
      const res = await deletePublicHolidayAction(id);
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleAddLeaveType(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    startTransition(async () => {
      const res = await createLeaveTypeAction({
        name: ltName,
        code: ltCode,
        defaultAnnualQuota: Number(ltQuota || 0),
        description: ltDesc,
        isPaid: true,
        requiresDocument: false,
        color: "#2563eb",
        allowHalfDay: true,
        allowCarryForward: false,
        allowEncashment: false,
        requiresHrApproval: false,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setLtName("");
      setLtCode("");
      setLtQuota("10");
      setLtDesc("");
      setMessage("Leave policy added and allocated to active staff.");
      router.refresh();
    });
  }

  function handleToggleLeaveType(id: string, quota: number, currentActive: boolean) {
    setError("");
    startTransition(async () => {
      const res = await updateLeaveTypePolicyAction({
        id,
        defaultAnnualQuota: quota,
        isActive: !currentActive,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleAddDepartment(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    startTransition(async () => {
      const res = await createDepartmentAction({
        name: deptName,
        code: deptCode,
        description: deptDesc,
      });
      if (!res.success) {
        setError(res.error);
        return;
      }
      setDeptName("");
      setDeptCode("");
      setDeptDesc("");
      setMessage("Department created.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Holidays & HR Policies
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Administer company public holidays, annual leave quotas, and organizational departments.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
          {message}
        </div>
      )}

      <Tabs defaultValue="holidays">
        <TabsList>
          <TabsTrigger value="holidays">Public Holidays ({holidays.length})</TabsTrigger>
          <TabsTrigger value="leave-policies">Leave Policies ({leaveTypes.length})</TabsTrigger>
          <TabsTrigger value="departments">Departments ({departments.length})</TabsTrigger>
        </TabsList>

        {/* Public Holidays */}
        <TabsContent value="holidays" className="space-y-6">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Add Public Holiday</CardTitle>
              <CardDescription>
                Holidays added here are excluded automatically when employees request leave.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddHoliday} className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Holiday Name</Label>
                  <Input
                    required
                    placeholder="Founders Day"
                    value={holidayName}
                    onChange={(e) => setHolidayName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Date</Label>
                  <Input
                    type="date"
                    required
                    value={holidayDate}
                    onChange={(e) => setHolidayDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Input
                    placeholder="Optional note"
                    value={holidayDesc}
                    onChange={(e) => setHolidayDesc(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full" disabled={isPending}>
                    <CalendarPlus className="h-4 w-4" />
                    Add Holiday
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Holiday</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {holidays.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="font-medium text-slate-900">{h.name}</TableCell>
                    <TableCell className="text-sm text-slate-600">
                      {formatDisplayDate(h.dateIso)}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {h.description || "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={isPending}
                        className="text-rose-600 hover:bg-rose-50"
                        onClick={() => handleDeleteHoliday(h.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Leave Policies */}
        <TabsContent value="leave-policies" className="space-y-6">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Create Leave Type Policy</CardTitle>
              <CardDescription>
                New leave types automatically allocate the default annual quota to active staff.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddLeaveType} className="grid gap-3 sm:grid-cols-5">
                <div className="space-y-1.5">
                  <Label>Policy Name</Label>
                  <Input
                    required
                    placeholder="Parental Leave"
                    value={ltName}
                    onChange={(e) => setLtName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Code</Label>
                  <Input
                    required
                    placeholder="PARENTAL"
                    value={ltCode}
                    onChange={(e) => setLtCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Annual Quota (Days)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={365}
                    required
                    value={ltQuota}
                    onChange={(e) => setLtQuota(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Input
                    placeholder="Optional summary"
                    value={ltDesc}
                    onChange={(e) => setLtDesc(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full" disabled={isPending}>
                    <Plus className="h-4 w-4" />
                    Add Policy
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Policy</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Annual Quota</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaveTypes.map((lt) => (
                  <TableRow key={lt.id}>
                    <TableCell>
                      <p className="font-medium text-slate-900">{lt.name}</p>
                      <p className="text-xs text-slate-500">{lt.description || "—"}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">{lt.code}</TableCell>
                    <TableCell className="font-semibold text-slate-900">
                      {lt.defaultAnnualQuota} days/yr
                    </TableCell>
                    <TableCell>
                      <Badge variant={lt.isActive ? "success" : "secondary"}>
                        {lt.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isPending}
                        onClick={() =>
                          handleToggleLeaveType(lt.id, lt.defaultAnnualQuota, lt.isActive)
                        }
                      >
                        {lt.isActive ? "Disable" : "Enable"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Departments */}
        <TabsContent value="departments" className="space-y-6">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Create Department</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddDepartment} className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1.5">
                  <Label>Department Name</Label>
                  <Input
                    required
                    placeholder="Customer Success"
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Code</Label>
                  <Input
                    required
                    placeholder="CS"
                    value={deptCode}
                    onChange={(e) => setDeptCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Input
                    placeholder="Onboarding and support"
                    value={deptDesc}
                    onChange={(e) => setDeptDesc(e.target.value)}
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" className="w-full" disabled={isPending}>
                    <Building2 className="h-4 w-4" />
                    Add Department
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Headcount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium text-slate-900">{d.name}</TableCell>
                    <TableCell className="font-mono text-xs text-slate-600">{d.code}</TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {d.description || "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-slate-900">
                      {d.employeeCount}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
