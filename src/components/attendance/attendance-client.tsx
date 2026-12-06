"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AttendanceStatus,
  RegularizationStatus,
  WorkMode,
} from "@prisma/client";
import { Check, Clock, Download, Edit3, Lock, Plus, Unlock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AttendanceStatusBadge } from "@/components/status-badge";
import { ClockWidget } from "@/components/attendance/clock-widget";
import { formatMinutesToHours } from "@/lib/utils";
import { formatDisplayDate, formatDisplayTime } from "@/lib/date";
import {
  createWorkShiftAction,
  reviewRegularizationAction,
  submitRegularizationAction,
  toggleAttendanceMonthLockAction,
  upsertAttendanceLogAction,
} from "@/modules/attendance/actions";

interface AttendanceRow {
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    departmentName: string;
  };
  summary: {
    presentDays: number;
    halfDays: number;
    leaveDays: number;
    totalMinutes: number;
    overtimeMinutes: number;
  };
  days: Array<{
    day: number;
    status: AttendanceStatus | null;
    totalMinutes: number;
  }>;
  dailyRecord: {
    clockInIso: string | null;
    clockOutIso: string | null;
    totalMinutes: number;
    lateMinutes: number;
    earlyDepartureMinutes: number;
    overtimeMinutes: number;
    workMode: WorkMode;
    status: AttendanceStatus;
    notes: string | null;
  } | null;
}

interface AttendanceClientProps {
  year: number;
  month: number;
  daysInMonth: number;
  selectedDateIso: string;
  departmentFilter: string;
  departments: Array<{ id: string; name: string }>;
  holidayDays: Array<{ day: number; name: string }>;
  matrixRows: AttendanceRow[];
  todayLog: {
    id: string;
    clockIn: string | null;
    clockOut: string | null;
    totalMinutes: number;
    overtimeMinutes: number;
    breakMinutes: number;
    workMode: WorkMode;
    status: AttendanceStatus;
  } | null;
  regularizations: Array<{
    id: string;
    employeeName: string;
    employeeCode: string;
    attendanceDateIso: string;
    requestedClockInIso: string;
    requestedClockOutIso: string;
    workMode: WorkMode;
    reason: string;
    status: RegularizationStatus;
  }>;
  shifts: Array<{
    id: string;
    name: string;
    code: string;
    startTime: string;
    endTime: string;
    breakMinutes: number;
    normalDailyMinutes: number;
    maxDailyOvertimeMinutes: number;
    overtimeMultiplier: number;
  }>;
  isMonthLocked: boolean;
  hasEmployeeProfile: boolean;
  canExportCsv: boolean;
  canManualOverride: boolean;
  canReviewRegularizations: boolean;
}

function CellBadge({
  status,
  isHoliday,
}: {
  status: AttendanceStatus | null;
  isHoliday: boolean;
}) {
  if (isHoliday && !status) {
    return (
      <span
        title="Public Holiday"
        className="inline-flex h-6 w-6 items-center justify-center rounded bg-slate-100 text-[10px] font-semibold text-slate-400"
      >
        PH
      </span>
    );
  }
  if (!status) {
    return <span className="text-xs text-slate-300">·</span>;
  }
  if (status === AttendanceStatus.PRESENT) {
    return (
      <span
        title="Present"
        className="inline-flex h-6 w-6 items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-[10px] font-bold text-emerald-700"
      >
        P
      </span>
    );
  }
  if (status === AttendanceStatus.HALF_DAY) {
    return (
      <span
        title="Half Day"
        className="inline-flex h-6 w-6 items-center justify-center rounded border border-amber-200 bg-amber-50 text-[10px] font-bold text-amber-700"
      >
        H
      </span>
    );
  }
  if (status === AttendanceStatus.ON_LEAVE) {
    return (
      <span
        title="On Leave"
        className="inline-flex h-6 w-6 items-center justify-center rounded border border-blue-200 bg-blue-50 text-[10px] font-bold text-blue-700"
      >
        L
      </span>
    );
  }
  return (
    <span
      title="Absent"
      className="inline-flex h-6 w-6 items-center justify-center rounded border border-rose-200 bg-rose-50 text-[10px] font-bold text-rose-700"
    >
      A
    </span>
  );
}

export function AttendanceClient({
  year,
  month,
  daysInMonth,
  selectedDateIso,
  departmentFilter,
  departments,
  holidayDays,
  matrixRows,
  todayLog,
  regularizations,
  shifts,
  isMonthLocked,
  hasEmployeeProfile,
  canExportCsv,
  canManualOverride,
  canReviewRegularizations,
}: AttendanceClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [overrideTarget, setOverrideTarget] = useState<{
    employeeId: string;
    employeeName: string;
    status: AttendanceStatus;
    totalMinutes: number;
    overtimeMinutes: number;
    notes: string;
  } | null>(null);
  const [overrideError, setOverrideError] = useState("");

  // Regularization form
  const [regDate, setRegDate] = useState(selectedDateIso);
  const [regIn, setRegIn] = useState("09:00");
  const [regOut, setRegOut] = useState("17:30");
  const [regMode, setRegMode] = useState<WorkMode>(WorkMode.OFFICE);
  const [regReason, setRegReason] = useState("");

  // Shift form
  const [shiftName, setShiftName] = useState("");
  const [shiftCode, setShiftCode] = useState("");
  const [shiftStart, setShiftStart] = useState("09:00");
  const [shiftEnd, setShiftEnd] = useState("17:30");

  const monthStr = `${year}-${String(month).padStart(2, "0")}`;
  const holidayDaySet = new Set(holidayDays.map((h) => h.day));

  function updateQuery(nextMonth: string, nextDept: string, nextDate: string) {
    const params = new URLSearchParams();
    params.set("month", nextMonth);
    if (nextDept && nextDept !== "ALL") params.set("departmentId", nextDept);
    if (nextDate) params.set("date", nextDate);
    router.push(`/attendance?${params.toString()}`);
  }

  function handleSaveOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!overrideTarget) return;
    setOverrideError("");

    startTransition(async () => {
      const res = await upsertAttendanceLogAction({
        employeeId: overrideTarget.employeeId,
        dateIso: selectedDateIso,
        status: overrideTarget.status,
        totalMinutes: overrideTarget.totalMinutes,
        overtimeMinutes: overrideTarget.overtimeMinutes,
        notes: overrideTarget.notes,
      });

      if (!res.success) {
        setOverrideError(res.error);
        return;
      }

      setOverrideTarget(null);
      router.refresh();
    });
  }

  function handleSubmitRegularization(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await submitRegularizationAction({
        attendanceDate: regDate,
        requestedClockInTime: regIn,
        requestedClockOutTime: regOut,
        workMode: regMode,
        reason: regReason,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setRegReason("");
      setFeedback({ ok: true, text: "Regularization request submitted." });
      router.refresh();
    });
  }

  function handleToggleLock() {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleAttendanceMonthLockAction(year, month, !isMonthLocked);
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setFeedback({ ok: true, text: res.message || "Month lock updated." });
      router.refresh();
    });
  }

  function handleAddShift(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createWorkShiftAction({
        name: shiftName,
        code: shiftCode,
        startTime: shiftStart,
        endTime: shiftEnd,
        breakMinutes: 30,
        normalDailyMinutes: 480,
        maxDailyOvertimeMinutes: 240,
      });
      if (!res.success) {
        setFeedback({ ok: false, text: res.error });
        return;
      }
      setShiftName("");
      setShiftCode("");
      setFeedback({ ok: true, text: "Shift added." });
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Attendance, Shifts & Labour Act Compliance
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Web/Mobile GPS/Biometric tracking, 8h/day & 48h/week rules, 1.5x Overtime, regularizations, and monthly lock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManualOverride && (
            <Button
              variant={isMonthLocked ? "destructive" : "outline"}
              onClick={handleToggleLock}
              disabled={isPending}
            >
              {isMonthLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {isMonthLocked ? `Unlock ${monthStr}` : `Lock ${monthStr}`}
            </Button>
          )}
          {canExportCsv && (
            <Button asChild>
              <a href={`/api/attendance/export?month=${monthStr}`}>
                <Download className="h-4 w-4" />
                Download Monthly Report (CSV)
              </a>
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Top Row: Clock Widget + Filters */}
      <div className="grid gap-6 lg:grid-cols-3">
        <ClockWidget todayLog={todayLog} hasEmployeeProfile={hasEmployeeProfile} />

        <Card className="border-slate-200 lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Period & Team Filters</CardTitle>
                <CardDescription>
                  Switch reporting month, daily inspection date, or department scope.
                </CardDescription>
              </div>
              {isMonthLocked && <Badge variant="destructive">Month Locked for Payroll</Badge>}
            </div>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="monthInput">Reporting Month</Label>
              <Input
                id="monthInput"
                type="month"
                value={monthStr}
                onChange={(e) => {
                  if (e.target.value) {
                    updateQuery(e.target.value, departmentFilter, `${e.target.value}-01`);
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dateInput">Daily View Date</Label>
              <Input
                id="dateInput"
                type="date"
                value={selectedDateIso}
                onChange={(e) => {
                  if (e.target.value) {
                    updateQuery(e.target.value.slice(0, 7), departmentFilter, e.target.value);
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select
                value={departmentFilter}
                onValueChange={(val) => updateQuery(monthStr, val, selectedDateIso)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Departments</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Daily Log ({selectedDateIso})</TabsTrigger>
          <TabsTrigger value="matrix">Monthly Matrix ({monthStr})</TabsTrigger>
          <TabsTrigger value="regularizations">
            Regularizations ({regularizations.length})
          </TabsTrigger>
          <TabsTrigger value="shifts">Shifts & Labour Act Rules</TabsTrigger>
        </TabsList>

        {/* Daily Table */}
        <TabsContent value="daily">
          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Clock In / Out</TableHead>
                  <TableHead>Worked</TableHead>
                  <TableHead>Late / Early</TableHead>
                  <TableHead>OT (1.5x)</TableHead>
                  <TableHead>Status</TableHead>
                  {canManualOverride && <TableHead className="text-right">Adjust</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {matrixRows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canManualOverride ? 8 : 7}
                      className="py-10 text-center text-sm text-slate-500"
                    >
                      No team members in this filter scope.
                    </TableCell>
                  </TableRow>
                ) : (
                  matrixRows.map((row) => (
                    <TableRow key={row.employee.id}>
                      <TableCell>
                        <p className="font-medium text-slate-900">{row.employee.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {row.employee.employeeCode} · {row.employee.departmentName}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {row.dailyRecord?.workMode ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {row.dailyRecord?.clockInIso
                          ? formatDisplayTime(row.dailyRecord.clockInIso)
                          : "—"}{" "}
                        –{" "}
                        {row.dailyRecord?.clockOutIso
                          ? formatDisplayTime(row.dailyRecord.clockOutIso)
                          : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-700">
                        {row.dailyRecord ? formatMinutesToHours(row.dailyRecord.totalMinutes) : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {row.dailyRecord
                          ? `${row.dailyRecord.lateMinutes}m / ${row.dailyRecord.earlyDepartureMinutes}m`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-blue-700">
                        {row.dailyRecord && row.dailyRecord.overtimeMinutes > 0
                          ? formatMinutesToHours(row.dailyRecord.overtimeMinutes)
                          : "0h 00m"}
                      </TableCell>
                      <TableCell>
                        {row.dailyRecord ? (
                          <AttendanceStatusBadge status={row.dailyRecord.status} />
                        ) : (
                          <span className="text-xs text-slate-400">No record</span>
                        )}
                      </TableCell>
                      {canManualOverride && (
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isMonthLocked}
                            onClick={() => {
                              setOverrideError("");
                              setOverrideTarget({
                                employeeId: row.employee.id,
                                employeeName: row.employee.fullName,
                                status: row.dailyRecord?.status ?? AttendanceStatus.PRESENT,
                                totalMinutes: row.dailyRecord?.totalMinutes ?? 480,
                                overtimeMinutes: row.dailyRecord?.overtimeMinutes ?? 0,
                                notes: row.dailyRecord?.notes ?? "",
                              });
                            }}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Monthly Matrix */}
        <TabsContent value="matrix">
          <Card className="border-slate-200 overflow-hidden">
            <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Legend:</span>
              <span className="inline-flex items-center gap-1.5">
                <CellBadge status={AttendanceStatus.PRESENT} isHoliday={false} /> Present
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CellBadge status={AttendanceStatus.HALF_DAY} isHoliday={false} /> Half Day
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CellBadge status={AttendanceStatus.ON_LEAVE} isHoliday={false} /> On Leave
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CellBadge status={AttendanceStatus.ABSENT} isHoliday={false} /> Absent
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CellBadge status={null} isHoliday={true} /> Public Holiday
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b border-slate-200 bg-slate-50">
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-50 px-4 py-2.5 text-left font-semibold text-slate-600">
                      Employee
                    </th>
                    <th className="px-2 py-2.5 text-center font-semibold text-slate-600">Days</th>
                    <th className="px-2 py-2.5 text-center font-semibold text-slate-600">Hours</th>
                    <th className="px-2 py-2.5 text-center font-semibold text-blue-600">OT</th>
                    {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((dayNum) => (
                      <th
                        key={dayNum}
                        className="min-w-[28px] px-1 py-2.5 text-center font-medium text-slate-500"
                      >
                        {dayNum}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matrixRows.map((row) => (
                    <tr key={row.employee.id} className="hover:bg-slate-50/60">
                      <td className="sticky left-0 z-10 whitespace-nowrap border-r border-slate-100 bg-white px-4 py-2 font-medium text-slate-900">
                        <div>{row.employee.fullName}</div>
                        <div className="text-[10px] text-slate-400">
                          {row.employee.employeeCode}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-center font-semibold text-slate-800">
                        {row.summary.presentDays + row.summary.halfDays * 0.5}
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-center font-mono text-slate-600">
                        {(row.summary.totalMinutes / 60).toFixed(1)}h
                      </td>
                      <td className="whitespace-nowrap px-2 py-2 text-center font-mono text-blue-600">
                        {(row.summary.overtimeMinutes / 60).toFixed(1)}h
                      </td>
                      {row.days.map((d) => (
                        <td key={d.day} className="px-0.5 py-2 text-center">
                          <CellBadge status={d.status} isHoliday={holidayDaySet.has(d.day)} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </TabsContent>

        {/* Regularizations Tab */}
        <TabsContent value="regularizations" className="space-y-6">
          {hasEmployeeProfile && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Request Attendance Regularization</CardTitle>
                <CardDescription>
                  Submit missed punch or remote shift corrections (Manager Approve → HR Verify).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmitRegularization} className="grid gap-3 sm:grid-cols-4">
                  <Input
                    type="date"
                    required
                    value={regDate}
                    onChange={(e) => setRegDate(e.target.value)}
                  />
                  <Input
                    type="time"
                    required
                    value={regIn}
                    onChange={(e) => setRegIn(e.target.value)}
                  />
                  <Input
                    type="time"
                    required
                    value={regOut}
                    onChange={(e) => setRegOut(e.target.value)}
                  />
                  <Select value={regMode} onValueChange={(v) => setRegMode(v as WorkMode)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={WorkMode.OFFICE}>Office</SelectItem>
                      <SelectItem value={WorkMode.REMOTE}>Remote</SelectItem>
                      <SelectItem value={WorkMode.FIELD}>Field</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="sm:col-span-3">
                    <Textarea
                      required
                      placeholder="Reason for missed check-in / correction..."
                      value={regReason}
                      onChange={(e) => setRegReason(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" className="w-full" disabled={isPending}>
                      Submit Correction
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Date & Requested Times</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  {canReviewRegularizations && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {regularizations.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={canReviewRegularizations ? 5 : 4}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No regularization requests found.
                    </TableCell>
                  </TableRow>
                ) : (
                  regularizations.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <p className="font-medium text-slate-900">{r.employeeName}</p>
                        <p className="text-xs text-slate-500">{r.employeeCode}</p>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {formatDisplayDate(r.attendanceDateIso)} ·{" "}
                        {formatDisplayTime(r.requestedClockInIso)} –{" "}
                        {formatDisplayTime(r.requestedClockOutIso)} ({r.workMode})
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">{r.reason}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            r.status === RegularizationStatus.HR_VERIFIED
                              ? "success"
                              : r.status === RegularizationStatus.REJECTED
                              ? "destructive"
                              : "warning"
                          }
                        >
                          {r.status.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      {canReviewRegularizations && (
                        <TableCell className="text-right">
                          {(r.status === RegularizationStatus.PENDING ||
                            (r.status === RegularizationStatus.MANAGER_APPROVED &&
                              canManualOverride)) && (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  startTransition(async () => {
                                    await reviewRegularizationAction(r.id, "APPROVE");
                                    router.refresh();
                                  })
                                }
                              >
                                <Check className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  startTransition(async () => {
                                    await reviewRegularizationAction(r.id, "REJECT");
                                    router.refresh();
                                  })
                                }
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Shifts & Labour Act Tab */}
        <TabsContent value="shifts" className="space-y-4">
          {canManualOverride && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Add Work Shift</CardTitle>
                <CardDescription>
                  Labour Act 2074 defaults: 8h/day normal, 48h/week max, 30-min rest break after 5h, max 4h/day & 24h/week OT @ 1.5x.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleAddShift} className="grid gap-3 sm:grid-cols-5">
                  <Input
                    required
                    placeholder="Shift Name"
                    value={shiftName}
                    onChange={(e) => setShiftName(e.target.value)}
                  />
                  <Input
                    required
                    placeholder="Code (e.g. MRN)"
                    value={shiftCode}
                    onChange={(e) => setShiftCode(e.target.value)}
                  />
                  <Input
                    type="time"
                    value={shiftStart}
                    onChange={(e) => setShiftStart(e.target.value)}
                  />
                  <Input
                    type="time"
                    value={shiftEnd}
                    onChange={(e) => setShiftEnd(e.target.value)}
                  />
                  <Button type="submit" disabled={isPending}>
                    <Plus className="h-4 w-4" />
                    Add Shift
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {shifts.map((s) => (
              <Card key={s.id} className="border-slate-200">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-600" />
                      <p className="font-semibold text-slate-900">{s.name}</p>
                    </div>
                    <Badge variant="secondary">{s.code}</Badge>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">
                    Hours: {s.startTime} – {s.endTime} · Rest Break: {s.breakMinutes}m after 5h ·
                    Daily Cap: {s.normalDailyMinutes / 60}h · OT Cap: {s.maxDailyOvertimeMinutes / 60}h @{" "}
                    {s.overtimeMultiplier}x
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Manual HR Attendance Override Dialog */}
      <Dialog
        open={Boolean(overrideTarget)}
        onOpenChange={(open) => {
          if (!open) setOverrideTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adjust Attendance Record</DialogTitle>
            <DialogDescription>
              {overrideTarget?.employeeName} · {selectedDateIso}
            </DialogDescription>
          </DialogHeader>
          {overrideTarget && (
            <form onSubmit={handleSaveOverride} className="space-y-4">
              {overrideError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {overrideError}
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select
                  value={overrideTarget.status}
                  onValueChange={(v) =>
                    setOverrideTarget({ ...overrideTarget, status: v as AttendanceStatus })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={AttendanceStatus.PRESENT}>Present</SelectItem>
                    <SelectItem value={AttendanceStatus.HALF_DAY}>Half Day</SelectItem>
                    <SelectItem value={AttendanceStatus.ON_LEAVE}>On Leave</SelectItem>
                    <SelectItem value={AttendanceStatus.ABSENT}>Absent</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="totalMinutes">Worked Minutes</Label>
                  <Input
                    id="totalMinutes"
                    type="number"
                    min={0}
                    max={1440}
                    value={overrideTarget.totalMinutes}
                    onChange={(e) =>
                      setOverrideTarget({
                        ...overrideTarget,
                        totalMinutes: Number(e.target.value || 0),
                      })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="otMinutes">OT Minutes (max 240)</Label>
                  <Input
                    id="otMinutes"
                    type="number"
                    min={0}
                    max={240}
                    value={overrideTarget.overtimeMinutes}
                    onChange={(e) =>
                      setOverrideTarget({
                        ...overrideTarget,
                        overtimeMinutes: Number(e.target.value || 0),
                      })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="attNotes">Admin Notes</Label>
                <Input
                  id="attNotes"
                  placeholder="Optional correction reason"
                  value={overrideTarget.notes}
                  onChange={(e) =>
                    setOverrideTarget({ ...overrideTarget, notes: e.target.value })
                  }
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOverrideTarget(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Saving..." : "Save Record"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
