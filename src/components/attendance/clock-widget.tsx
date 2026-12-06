"use client";

import React, { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  LogIn,
  LogOut,
  CheckCircle2,
  CalendarOff,
  MapPin,
} from "lucide-react";
import { AttendanceSource, AttendanceStatus, WorkMode } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatMinutesToHours } from "@/lib/utils";
import { formatDisplayTime } from "@/lib/date";
import { clockInAction, clockOutAction } from "@/modules/attendance/actions";

interface ClockWidgetProps {
  todayLog: {
    id: string;
    clockIn: string | null;
    clockOut: string | null;
    totalMinutes: number;
    overtimeMinutes?: number;
    breakMinutes?: number;
    workMode?: WorkMode;
    status: AttendanceStatus;
  } | null;
  hasEmployeeProfile: boolean;
}

function formatElapsed(startIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(startIso).getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

export function ClockWidget({ todayLog, hasEmployeeProfile }: ClockWidgetProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [workMode, setWorkMode] = useState<WorkMode>(WorkMode.OFFICE);
  const [useGps, setUseGps] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isOnLeave = todayLog?.status === AttendanceStatus.ON_LEAVE;
  const isClockedIn = Boolean(todayLog?.clockIn && !todayLog?.clockOut);
  const isCompleted = Boolean(todayLog?.clockIn && todayLog?.clockOut);

  useEffect(() => {
    if (!isClockedIn) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isClockedIn]);

  function handleClockIn() {
    setError("");
    if (useGps && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          startTransition(async () => {
            const res = await clockInAction({
              workMode,
              source: AttendanceSource.MOBILE_GPS,
              gpsLat: pos.coords.latitude,
              gpsLng: pos.coords.longitude,
              gpsLocationLabel: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
            });
            if (!res.success) setError(res.error);
            else router.refresh();
          });
        },
        () => {
          startTransition(async () => {
            const res = await clockInAction({ workMode, source: AttendanceSource.WEB });
            if (!res.success) setError(res.error);
            else router.refresh();
          });
        },
        { timeout: 5000 }
      );
      return;
    }

    startTransition(async () => {
      const res = await clockInAction({ workMode, source: AttendanceSource.WEB });
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleClockOut() {
    setError("");
    startTransition(async () => {
      const res = await clockOutAction();
      if (!res.success) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card className="border-slate-200 bg-white">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div>
          <CardTitle className="text-base">Today&apos;s Attendance</CardTitle>
          <p className="mt-1 text-xs text-slate-500">
            {new Intl.DateTimeFormat("en-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
            }).format(new Date())}
          </p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <Clock className="h-4 w-4" />
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {!hasEmployeeProfile ? (
          <p className="text-sm text-slate-500">No employee profile linked to your user account.</p>
        ) : isOnLeave ? (
          <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-sm text-blue-800">
            <CalendarOff className="h-4 w-4 shrink-0" />
            <span>You have approved leave scheduled for today.</span>
          </div>
        ) : (
          <>
            <div className="flex items-baseline justify-between rounded-lg border border-slate-100 bg-slate-50/80 px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {isClockedIn
                    ? `Active (${todayLog?.workMode ?? "OFFICE"})`
                    : isCompleted
                    ? "Logged Duration"
                    : "Not Clocked In"}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-slate-900">
                  {isClockedIn && todayLog?.clockIn
                    ? formatElapsed(todayLog.clockIn, nowMs)
                    : isCompleted && todayLog
                    ? formatMinutesToHours(todayLog.totalMinutes)
                    : "00:00:00"}
                </p>
              </div>
              <div className="text-right text-xs text-slate-500">
                {todayLog?.clockIn && (
                  <p>
                    In:{" "}
                    <span className="font-medium text-slate-700">
                      {formatDisplayTime(todayLog.clockIn)}
                    </span>
                  </p>
                )}
                {todayLog?.clockOut && (
                  <p>
                    Out:{" "}
                    <span className="font-medium text-slate-700">
                      {formatDisplayTime(todayLog.clockOut)}
                    </span>
                  </p>
                )}
                {isCompleted && (todayLog?.overtimeMinutes ?? 0) > 0 && (
                  <p className="font-semibold text-blue-600">
                    OT: {formatMinutesToHours(todayLog?.overtimeMinutes ?? 0)}
                  </p>
                )}
              </div>
            </div>

            {!isClockedIn && !isCompleted && (
              <div className="flex items-center gap-2">
                <Select value={workMode} onValueChange={(v) => setWorkMode(v as WorkMode)}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={WorkMode.OFFICE}>Office</SelectItem>
                    <SelectItem value={WorkMode.REMOTE}>Remote (WFH)</SelectItem>
                    <SelectItem value={WorkMode.FIELD}>Field Visit</SelectItem>
                  </SelectContent>
                </Select>
                <button
                  type="button"
                  onClick={() => setUseGps((v) => !v)}
                  className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                    useGps
                      ? "border-blue-500 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  GPS
                </button>
              </div>
            )}

            {error && (
              <p className="rounded-md bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700">
                {error}
              </p>
            )}

            {isCompleted ? (
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  Shift recorded ({todayLog?.status.replace("_", " ")}
                  {(todayLog?.breakMinutes ?? 0) > 0
                    ? `, ${todayLog?.breakMinutes}m rest break deducted`
                    : ""}
                  ).
                </span>
              </div>
            ) : isClockedIn ? (
              <Button
                variant="destructive"
                className="w-full"
                onClick={handleClockOut}
                disabled={isPending}
              >
                <LogOut className="h-4 w-4" />
                {isPending ? "Clocking out..." : "Clock Out"}
              </Button>
            ) : (
              <Button className="w-full" onClick={handleClockIn} disabled={isPending}>
                <LogIn className="h-4 w-4" />
                {isPending ? "Clocking in..." : "Clock In Now"}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
