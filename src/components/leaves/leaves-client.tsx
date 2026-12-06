"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LeaveRequestStatus } from "@prisma/client";
import { Ban, CalendarDays, Check, Coins, MessageSquare, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { LeaveStatusBadge } from "@/components/status-badge";
import { RequestLeaveModal } from "@/components/leaves/request-leave-modal";
import { CalendarLeaveEvent, LeaveCalendar } from "@/components/leaves/leave-calendar";
import { formatCurrencyMinor } from "@/lib/utils";
import { formatDisplayDate } from "@/lib/date";
import {
  cancelLeaveRequestAction,
  reviewLeaveEncashmentAction,
  reviewLeaveRequestAction,
  submitLeaveEncashmentAction,
} from "@/modules/leaves/actions";
import { runLeaveCarryForwardAction } from "@/modules/holidays/actions";

interface LeavesClientProps {
  currentYear: number;
  leaveTypes: Array<{
    id: string;
    name: string;
    code: string;
    defaultAnnualQuota: number;
    maxAccumulationDays: number | null;
    allowEncashment: boolean;
    color: string;
  }>;
  myBalances: Array<{
    id: string;
    leaveTypeId: string;
    allocated: number;
    carriedForward: number;
    used: number;
    encashed: number;
    remaining: number;
    leaveType: { id: string; name: string; color: string; maxAccumulationDays: number | null };
  }>;
  myRequests: Array<{
    id: string;
    startDateIso: string;
    endDateIso: string;
    businessDays: number;
    isHalfDay: boolean;
    isEmergency: boolean;
    reason: string;
    status: LeaveRequestStatus;
    reviewComment: string | null;
    leaveType: { name: string; color: string };
    reviewedBy: { fullName: string } | null;
  }>;
  approvalQueue: Array<{
    id: string;
    startDateIso: string;
    endDateIso: string;
    businessDays: number;
    isHalfDay: boolean;
    isEmergency: boolean;
    reason: string;
    status: LeaveRequestStatus;
    reviewComment: string | null;
    remainingBalance: number | null;
    leaveType: { name: string };
    employee: {
      fullName: string;
      employeeCode: string;
      designation: string;
      departmentName: string;
    };
  }>;
  encashments: Array<{
    id: string;
    employeeName: string;
    leaveTypeName: string;
    daysEncashed: number;
    amountMinor: number;
    status: LeaveRequestStatus;
  }>;
  publicHolidays: Array<{ id: string; name: string; dateIso: string; description: string | null }>;
  calendarLeaves: CalendarLeaveEvent[];
  weeklyHolidayDay: number;
  canReviewQueue: boolean;
  isAdmin: boolean;
}

export function LeavesClient({
  currentYear,
  leaveTypes,
  myBalances,
  myRequests,
  approvalQueue,
  encashments,
  publicHolidays,
  calendarLeaves,
  weeklyHolidayDay,
  canReviewQueue,
  isAdmin,
}: LeavesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [actionError, setActionError] = useState("");
  const [actionMsg, setActionMsg] = useState("");
  const [reviewTarget, setReviewTarget] = useState<{
    id: string;
    employeeName: string;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [reviewComment, setReviewComment] = useState("");

  const encashableTypes = leaveTypes.filter((lt) => lt.allowEncashment);
  const [encashType, setEncashType] = useState(encashableTypes[0]?.id ?? "");
  const [encashDays, setEncashDays] = useState("5");

  const pendingQueueCount = approvalQueue.filter(
    (r) =>
      r.status === LeaveRequestStatus.PENDING ||
      r.status === LeaveRequestStatus.MANAGER_APPROVED
  ).length;

  function handleCancel(id: string) {
    setActionError("");
    startTransition(async () => {
      const res = await cancelLeaveRequestAction(id);
      if (!res.success) {
        setActionError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewTarget) return;
    setActionError("");

    startTransition(async () => {
      const res = await reviewLeaveRequestAction({
        leaveRequestId: reviewTarget.id,
        decision: reviewTarget.decision,
        reviewComment,
      });

      if (!res.success) {
        setActionError(res.error);
        return;
      }

      setReviewTarget(null);
      setReviewComment("");
      router.refresh();
    });
  }

  function handleRequestEncashment(e: React.FormEvent) {
    e.preventDefault();
    setActionError("");
    setActionMsg("");
    startTransition(async () => {
      const res = await submitLeaveEncashmentAction({
        leaveTypeId: encashType,
        daysEncashed: Number(encashDays || 1),
      });
      if (!res.success) {
        setActionError(res.error);
        return;
      }
      setActionMsg("Leave encashment request submitted.");
      router.refresh();
    });
  }

  function handleCarryForward() {
    setActionError("");
    setActionMsg("");
    startTransition(async () => {
      const res = await runLeaveCarryForwardAction();
      if (!res.success) {
        setActionError(res.error);
        return;
      }
      setActionMsg(res.message || "Carry-forward completed.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Leave Management (Labour Act 2074)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Statutory leave quotas, half-day & emergency leaves, carry-forward caps, encashment, and manager/HR approvals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <Button variant="outline" onClick={handleCarryForward} disabled={isPending}>
              <RefreshCw className="h-4 w-4" />
              Run Carry-Forward
            </Button>
          )}
          <RequestLeaveModal
            leaveTypes={leaveTypes.map((lt) => ({ id: lt.id, name: lt.name, code: lt.code }))}
            balances={myBalances.map((b) => ({
              leaveTypeId: b.leaveTypeId,
              remaining: b.remaining,
            }))}
          />
        </div>
      </div>

      {actionError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700">
          {actionError}
        </div>
      )}
      {actionMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700">
          {actionMsg}
        </div>
      )}

      {/* Balance Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {myBalances.map((bal) => (
          <Card key={bal.id} className="border-slate-200">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-800">{bal.leaveType.name}</p>
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: bal.leaveType.color }}
                />
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-3xl font-bold tracking-tight text-slate-900">
                  {bal.remaining}
                </span>
                <span className="text-xs text-slate-500">days remaining ({currentYear})</span>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {bal.used} used · {bal.allocated} quota
                {bal.carriedForward > 0 ? ` · +${bal.carriedForward} carried` : ""}
                {bal.leaveType.maxAccumulationDays
                  ? ` · Max accum: ${bal.leaveType.maxAccumulationDays}d`
                  : ""}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue={canReviewQueue && pendingQueueCount > 0 ? "approvals" : "my-requests"}>
        <TabsList>
          <TabsTrigger value="my-requests">My Leave Requests ({myRequests.length})</TabsTrigger>
          {canReviewQueue && (
            <TabsTrigger value="approvals">
              Approval Queue
              {pendingQueueCount > 0 && (
                <span className="ml-2 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingQueueCount}
                </span>
              )}
            </TabsTrigger>
          )}
          <TabsTrigger value="encashment">Encashment ({encashments.length})</TabsTrigger>
          <TabsTrigger value="calendar">Team Calendar</TabsTrigger>
          <TabsTrigger value="holidays">Public Holidays ({publicHolidays.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="my-requests">
          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Leave Type</TableHead>
                  <TableHead>Date Range</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reviewer Notes</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myRequests.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-sm text-slate-500">
                      You haven&apos;t submitted any leave requests yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  myRequests.map((req) => (
                    <TableRow key={req.id}>
                      <TableCell className="font-medium text-slate-900">
                        {req.leaveType.name}
                        {req.isHalfDay && (
                          <Badge variant="secondary" className="ml-2">
                            Half Day
                          </Badge>
                        )}
                        {req.isEmergency && (
                          <Badge variant="warning" className="ml-1">
                            Emergency
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-slate-600">
                        {formatDisplayDate(req.startDateIso)} – {formatDisplayDate(req.endDateIso)}
                      </TableCell>
                      <TableCell className="font-semibold text-slate-800">
                        {req.businessDays}d
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-slate-600">
                        {req.reason}
                      </TableCell>
                      <TableCell>
                        <LeaveStatusBadge status={req.status} />
                      </TableCell>
                      <TableCell className="max-w-xs text-xs text-slate-500">
                        {req.reviewComment
                          ? `${req.reviewComment}${req.reviewedBy ? ` (${req.reviewedBy.fullName})` : ""}`
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {req.status === LeaveRequestStatus.PENDING && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            className="text-slate-500 hover:text-rose-600"
                            onClick={() => handleCancel(req.id)}
                          >
                            <Ban className="h-3.5 w-3.5" />
                            Cancel
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {canReviewQueue && (
          <TabsContent value="approvals">
            <Card className="border-slate-200 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Type & Dates</TableHead>
                    <TableHead>Days / Balance</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Decision</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {approvalQueue.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        No team leave requests in your queue.
                      </TableCell>
                    </TableRow>
                  ) : (
                    approvalQueue.map((req) => (
                      <TableRow key={req.id}>
                        <TableCell>
                          <p className="font-medium text-slate-900">{req.employee.fullName}</p>
                          <p className="text-xs text-slate-500">
                            {req.employee.employeeCode} · {req.employee.departmentName}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium text-slate-800">
                            {req.leaveType.name}
                            {req.isEmergency ? " (Emergency)" : ""}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatDisplayDate(req.startDateIso)} – {formatDisplayDate(req.endDateIso)}
                          </p>
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold text-slate-900">{req.businessDays} day(s)</p>
                          <p className="text-xs text-slate-500">
                            {req.remainingBalance !== null
                              ? `${req.remainingBalance}d remaining`
                              : "—"}
                          </p>
                        </TableCell>
                        <TableCell className="max-w-xs text-xs text-slate-600">
                          {req.reason}
                        </TableCell>
                        <TableCell>
                          <LeaveStatusBadge status={req.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          {(req.status === LeaveRequestStatus.PENDING ||
                            (req.status === LeaveRequestStatus.MANAGER_APPROVED && isAdmin)) ? (
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                onClick={() => {
                                  setReviewComment("");
                                  setReviewTarget({
                                    id: req.id,
                                    employeeName: req.employee.fullName,
                                    decision: "APPROVED",
                                  });
                                }}
                              >
                                <Check className="h-3.5 w-3.5" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                                onClick={() => {
                                  setReviewComment("");
                                  setReviewTarget({
                                    id: req.id,
                                    employeeName: req.employee.fullName,
                                    decision: "REJECTED",
                                  });
                                }}
                              >
                                <X className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {req.reviewComment || "Processed"}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="encashment" className="space-y-4">
          {encashableTypes.length > 0 && (
            <Card className="border-slate-200">
              <CardHeader>
                <CardTitle className="text-base">Request Leave Encashment</CardTitle>
                <CardDescription>
                  Convert eligible accumulated leave days (e.g., Home Leave) into cash payout.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRequestEncashment} className="grid gap-3 sm:grid-cols-3">
                  <Select value={encashType} onValueChange={setEncashType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {encashableTypes.map((lt) => (
                        <SelectItem key={lt.id} value={lt.id}>
                          {lt.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    min={0.5}
                    step="0.5"
                    value={encashDays}
                    onChange={(e) => setEncashDays(e.target.value)}
                    placeholder="Days to encash"
                  />
                  <Button type="submit" disabled={isPending}>
                    <Coins className="h-4 w-4" />
                    Request Encashment
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <Card className="border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Leave Type</TableHead>
                  <TableHead>Days</TableHead>
                  <TableHead>Estimated Value</TableHead>
                  <TableHead>Status</TableHead>
                  {isAdmin && <TableHead className="text-right">Action</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {encashments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={isAdmin ? 6 : 5}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No leave encashment requests yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  encashments.map((enc) => (
                    <TableRow key={enc.id}>
                      <TableCell className="font-medium text-slate-900">
                        {enc.employeeName}
                      </TableCell>
                      <TableCell>{enc.leaveTypeName}</TableCell>
                      <TableCell>{enc.daysEncashed}d</TableCell>
                      <TableCell>{formatCurrencyMinor(enc.amountMinor, "NPR")}</TableCell>
                      <TableCell>
                        <LeaveStatusBadge status={enc.status} />
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          {enc.status === LeaveRequestStatus.PENDING && (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  startTransition(async () => {
                                    await reviewLeaveEncashmentAction(enc.id, "APPROVED");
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
                                    await reviewLeaveEncashmentAction(enc.id, "REJECTED");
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

        <TabsContent value="calendar">
          <LeaveCalendar
            leaves={calendarLeaves}
            holidays={publicHolidays.map((h) => ({ id: h.id, name: h.name, dateIso: h.dateIso }))}
            weeklyHolidayDay={weeklyHolidayDay}
          />
        </TabsContent>

        <TabsContent value="holidays">
          <Card className="border-slate-200">
            <CardHeader>
              <CardTitle className="text-base">Company Public Holidays</CardTitle>
              <CardDescription>
                Dates listed here are automatically excluded when calculating leave business days.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {publicHolidays.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{h.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {h.description || "Company-wide observed holiday"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700">
                    <CalendarDays className="h-3.5 w-3.5 text-blue-600" />
                    {formatDisplayDate(h.dateIso)}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Approve/Reject Comment Modal */}
      <Dialog
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reviewTarget?.decision === "APPROVED" ? "Approve Leave Request" : "Reject Leave Request"}
            </DialogTitle>
            <DialogDescription>
              {reviewTarget?.decision === "APPROVED"
                ? `Approving will update ${reviewTarget?.employeeName}'s leave balance and attendance log.`
                : `Provide an optional note explaining why ${reviewTarget?.employeeName}'s request was declined.`}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reviewComment" className="flex items-center gap-1.5">
                <MessageSquare className="h-3.5 w-3.5 text-slate-400" />
                Comment (Optional)
              </Label>
              <Textarea
                id="reviewComment"
                placeholder="Add a note for the employee..."
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReviewTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant={reviewTarget?.decision === "APPROVED" ? "default" : "destructive"}
                disabled={isPending}
              >
                {isPending
                  ? "Processing..."
                  : reviewTarget?.decision === "APPROVED"
                  ? "Confirm Approval"
                  : "Confirm Rejection"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
