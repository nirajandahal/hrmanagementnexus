"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { HalfDaySession } from "@prisma/client";
import { CalendarPlus, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  previewBusinessDaysAction,
  submitLeaveRequestAction,
} from "@/modules/leaves/actions";

interface LeaveTypeOption {
  id: string;
  name: string;
  code: string;
}

interface LeaveBalanceOption {
  leaveTypeId: string;
  remaining: number;
}

interface RequestLeaveModalProps {
  leaveTypes: LeaveTypeOption[];
  balances: LeaveBalanceOption[];
  triggerLabel?: string;
}

export function RequestLeaveModal({
  leaveTypes,
  balances,
  triggerLabel = "Request Leave",
}: RequestLeaveModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState(leaveTypes[0]?.id ?? "");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDaySession, setHalfDaySession] = useState<HalfDaySession>(HalfDaySession.FIRST_HALF);
  const [isEmergency, setIsEmergency] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [preview, setPreview] = useState<{
    businessDays: number;
    weekendDays: number;
    holidayDates: string[];
  } | null>(null);

  const selectedBalance = balances.find((b) => b.leaveTypeId === leaveTypeId)?.remaining ?? null;

  useEffect(() => {
    const effectiveEnd = isHalfDay ? startDate : endDate;
    if (!startDate || !effectiveEnd) {
      setPreview(null);
      return;
    }

    let cancelled = false;
    previewBusinessDaysAction(startDate, effectiveEnd, isHalfDay).then((res) => {
      if (!cancelled && res.success) {
        setPreview(res.data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [startDate, endDate, isHalfDay]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    startTransition(async () => {
      const res = await submitLeaveRequestAction({
        leaveTypeId,
        startDate,
        endDate: isHalfDay ? startDate : endDate,
        isHalfDay,
        halfDaySession: isHalfDay ? halfDaySession : undefined,
        isEmergency,
        reason,
      });

      if (!res.success) {
        setError(res.error);
        return;
      }

      setOpen(false);
      setStartDate("");
      setEndDate("");
      setIsHalfDay(false);
      setIsEmergency(false);
      setReason("");
      setPreview(null);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <CalendarPlus className="h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request Time Off</DialogTitle>
          <DialogDescription>
            Weekly holidays and company public holidays are automatically excluded from your balance deduction.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Leave Type</Label>
              {selectedBalance !== null && (
                <span className="text-xs font-medium text-blue-600">
                  {selectedBalance} day(s) available
                </span>
              )}
            </div>
            <Select value={leaveTypeId} onValueChange={setLeaveTypeId}>
              <SelectTrigger>
                <SelectValue placeholder="Select leave type" />
              </SelectTrigger>
              <SelectContent>
                {leaveTypes.map((lt) => (
                  <SelectItem key={lt.id} value={lt.id}>
                    {lt.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isHalfDay}
                onChange={(e) => {
                  setIsHalfDay(e.target.checked);
                  if (e.target.checked && startDate) setEndDate(startDate);
                }}
                className="rounded border-slate-300"
              />
              Half-day Leave (0.5d)
            </label>

            <label className="flex cursor-pointer items-center gap-2 font-medium text-amber-700">
              <input
                type="checkbox"
                checked={isEmergency}
                onChange={(e) => setIsEmergency(e.target.checked)}
                className="rounded border-slate-300"
              />
              Emergency Leave
            </label>
          </div>

          {isHalfDay && (
            <div className="space-y-1.5">
              <Label>Half-Day Session</Label>
              <Select
                value={halfDaySession}
                onValueChange={(v) => setHalfDaySession(v as HalfDaySession)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={HalfDaySession.FIRST_HALF}>First Half (Morning)</SelectItem>
                  <SelectItem value={HalfDaySession.SECOND_HALF}>Second Half (Afternoon)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="startDate">{isHalfDay ? "Date" : "Start Date"}</Label>
              <Input
                id="startDate"
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (isHalfDay || !endDate || e.target.value > endDate) {
                    setEndDate(e.target.value);
                  }
                }}
              />
            </div>
            {!isHalfDay && (
              <div className="space-y-1.5">
                <Label htmlFor="endDate">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  required
                  min={startDate || undefined}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            )}
          </div>

          {preview && (
            <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
              <div>
                <p className="font-semibold text-slate-800">
                  {preview.businessDays} working day(s) will be deducted
                </p>
                <p className="mt-0.5 text-slate-500">
                  Excluded: {preview.weekendDays} weekly holiday(s)
                  {preview.holidayDates.length > 0
                    ? `, ${preview.holidayDates.length} public holiday(s)`
                    : ""}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="reason">Reason / Coverage Notes</Label>
            <Textarea
              id="reason"
              required
              placeholder="Briefly describe your leave reason and any handoff notes..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !leaveTypeId}>
              {isPending ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
