"use client";

import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { LeaveRequestStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export interface CalendarLeaveEvent {
  id: string;
  employeeName: string;
  employeeCode: string;
  leaveTypeName: string;
  color: string;
  startDateIso: string;
  endDateIso: string;
  status: LeaveRequestStatus;
  isHalfDay: boolean;
}

export interface CalendarHolidayEvent {
  id: string;
  name: string;
  dateIso: string;
}

interface LeaveCalendarProps {
  leaves: CalendarLeaveEvent[];
  holidays: CalendarHolidayEvent[];
  weeklyHolidayDay: number; // 0=Sun..6=Sat
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function LeaveCalendar({ leaves, holidays, weeklyHolidayDay }: LeaveCalendarProps) {
  const now = new Date();
  const [year, setYear] = useState(now.getUTCFullYear());
  const [month, setMonth] = useState(now.getUTCMonth()); // 0..11

  function prevMonth() {
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  }

  const holidayMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const h of holidays) {
      map.set(h.dateIso, h.name);
    }
    return map;
  }, [holidays]);

  const cells = useMemo(() => {
    const firstDayOfWeek = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const list: Array<{ day: number | null; iso: string | null; dow: number }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      list.push({ day: null, iso: null, dow: i });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dow = new Date(Date.UTC(year, month, d)).getUTCDay();
      list.push({ day: d, iso, dow });
    }

    return list;
  }, [year, month]);

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month, 1)));

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <Card className="border-slate-200">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="h-4 w-4 text-blue-600" />
            Team Leave & Holiday Calendar
          </CardTitle>
          <CardDescription>
            Visual monthly coverage view showing approved & pending leaves, weekly offs, and public holidays.
          </CardDescription>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" onClick={prevMonth}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-semibold text-slate-900">
            {monthLabel}
          </span>
          <Button type="button" variant="outline" size="icon" onClick={nextMonth}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Approved Leave
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-amber-500 bg-amber-100" /> Pending Approval
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Public Holiday
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded bg-slate-200" /> Weekly Holiday ({WEEKDAYS[weeklyHolidayDay]})
          </span>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[700px] rounded-xl border border-slate-200 overflow-hidden">
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
              {WEEKDAYS.map((wd, idx) => (
                <div
                  key={wd}
                  className={`py-2.5 ${idx === weeklyHolidayDay ? "text-rose-600" : ""}`}
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 bg-white">
              {cells.map((cell, idx) => {
                if (!cell.day || !cell.iso) {
                  return <div key={`empty-${idx}`} className="min-h-[92px] bg-slate-50/40 p-1.5" />;
                }

                const isWeeklyOff = cell.dow === weeklyHolidayDay;
                const holidayName = holidayMap.get(cell.iso);
                const isToday = cell.iso === todayIso;

                const dayLeaves = leaves.filter(
                  (l) => cell.iso! >= l.startDateIso && cell.iso! <= l.endDateIso
                );

                return (
                  <div
                    key={cell.iso}
                    className={`min-h-[96px] p-1.5 ${
                      isWeeklyOff ? "bg-slate-50/80" : holidayName ? "bg-rose-50/40" : "bg-white"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                          isToday
                            ? "bg-blue-600 text-white"
                            : isWeeklyOff
                            ? "text-rose-600"
                            : "text-slate-700"
                        }`}
                      >
                        {cell.day}
                      </span>
                      {isWeeklyOff && (
                        <span className="text-[10px] font-medium text-slate-400">Off</span>
                      )}
                    </div>

                    <div className="space-y-1">
                      {holidayName && (
                        <div
                          title={holidayName}
                          className="truncate rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700"
                        >
                          {holidayName}
                        </div>
                      )}

                      {!isWeeklyOff &&
                        !holidayName &&
                        dayLeaves.slice(0, 3).map((lv) => {
                          const isPending =
                            lv.status === LeaveRequestStatus.PENDING ||
                            lv.status === LeaveRequestStatus.MANAGER_APPROVED;
                          return (
                            <div
                              key={lv.id}
                              title={`${lv.employeeName} — ${lv.leaveTypeName} (${lv.status})`}
                              className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                isPending
                                  ? "border border-amber-300 bg-amber-50 text-amber-800"
                                  : "text-white"
                              }`}
                              style={!isPending ? { backgroundColor: lv.color || "#2563eb" } : undefined}
                            >
                              {lv.employeeName.split(" ")[0]}
                              {lv.isHalfDay ? " (½)" : ""} · {lv.leaveTypeName.split(" ")[0]}
                            </div>
                          );
                        })}

                      {!isWeeklyOff && !holidayName && dayLeaves.length > 3 && (
                        <Badge variant="secondary" className="px-1 py-0 text-[9px]">
                          +{dayLeaves.length - 3} more
                        </Badge>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
