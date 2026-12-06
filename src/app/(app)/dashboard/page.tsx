import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Cake,
  CalendarDays,
  CheckCircle,
  Clock3,
  FileClock,
  Megaphone,
  PartyPopper,
  PlaneTakeoff,
  Users,
} from "lucide-react";
import { requireAuth } from "@/modules/auth/rbac";
import { getDashboardData } from "@/modules/dashboard/queries";
import { getUpcomingReminders } from "@/modules/dashboard/reminders";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ClockWidget } from "@/components/attendance/clock-widget";
import { RequestLeaveModal } from "@/components/leaves/request-leave-modal";
import { LeaveStatusBadge } from "@/components/status-badge";
import { formatDisplayDate, formatDisplayTime } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const actor = await requireAuth();
  const [data, reminders] = await Promise.all([
    getDashboardData(actor),
    getUpcomingReminders(actor, 60),
  ]);

  const kpiCards = [
    {
      label: "Total Active Employees",
      value: data.kpis.totalActiveEmployees,
      sub: data.kpis.scopeLabel,
      icon: Users,
      tone: "bg-blue-50 text-blue-600",
    },
    {
      label: "Present Today",
      value: data.kpis.presentTodayCount,
      sub: "Clocked in / Logged",
      icon: CheckCircle,
      tone: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "On Leave Today",
      value: data.kpis.onLeaveTodayCount,
      sub: "Approved time off",
      icon: PlaneTakeoff,
      tone: "bg-amber-50 text-amber-600",
    },
    {
      label: "Pending Leave Approvals",
      value: data.kpis.pendingApprovalsCount,
      sub: actor.role === "EMPLOYEE" ? "Your pending requests" : "Awaiting action",
      icon: FileClock,
      tone: "bg-indigo-50 text-indigo-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back, {actor.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Here is your workforce snapshot, attendance status, and leave activity for today.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <RequestLeaveModal
            leaveTypes={data.leaveTypes.map((lt) => ({
              id: lt.id,
              name: lt.name,
              code: lt.code,
            }))}
            balances={data.myBalances.map((b) => ({
              leaveTypeId: b.leaveTypeId,
              remaining: b.remaining,
            }))}
          />
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="border-slate-200">
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
                    {kpi.value}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">{kpi.sub}</p>
                </div>
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${kpi.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Clock Widget + Personal Leave Balances + Upcoming Holidays */}
      <div className="grid gap-6 lg:grid-cols-3">
        <ClockWidget
          hasEmployeeProfile={Boolean(actor.employeeId)}
          todayLog={
            data.todayAttendance
              ? {
                  id: data.todayAttendance.id,
                  clockIn: data.todayAttendance.clockIn?.toISOString() ?? null,
                  clockOut: data.todayAttendance.clockOut?.toISOString() ?? null,
                  totalMinutes: data.todayAttendance.totalMinutes,
                  overtimeMinutes: data.todayAttendance.overtimeMinutes,
                  breakMinutes: data.todayAttendance.breakMinutes,
                  workMode: data.todayAttendance.workMode,
                  status: data.todayAttendance.status,
                }
              : null
          }
        />

        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">My Leave Balances</CardTitle>
              <CardDescription>Current calendar year quotas</CardDescription>
            </div>
            <Link
              href="/leaves"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              Details <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.myBalances.length === 0 ? (
              <p className="text-sm text-slate-500">No leave balances configured yet.</p>
            ) : (
              data.myBalances.slice(0, 4).map((bal) => {
                const pct =
                  bal.allocated > 0
                    ? Math.min(100, Math.round((bal.remaining / bal.allocated) * 100))
                    : 0;
                return (
                  <div key={bal.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{bal.leaveType.name}</span>
                      <span className="text-slate-500">
                        <strong className="text-slate-900">{bal.remaining}</strong> / {bal.allocated}{" "}
                        days left
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: bal.leaveType.color || "#2563eb",
                        }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Company Notices & Holidays</CardTitle>
              <CardDescription>Latest announcements & upcoming holidays</CardDescription>
            </div>
            <CalendarDays className="h-4 w-4 text-slate-400" />
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.latestNotices.map((n) => (
              <Link
                key={n.id}
                href="/ess"
                className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/50 px-3 py-2 text-xs hover:bg-blue-50"
              >
                <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">{n.title}</p>
                  <p className="truncate text-slate-600">{n.content}</p>
                </div>
              </Link>
            ))}
            {data.upcomingHolidays.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2"
              >
                <p className="text-xs font-medium text-slate-800">{h.name}</p>
                <span className="rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                  {formatDisplayDate(h.date)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Celebrations (Birthdays / Anniversaries) & HR Compliance Reminders */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cake className="h-4 w-4 text-pink-600" />
              Upcoming Birthdays & Work Anniversaries
            </CardTitle>
            <CardDescription>Team milestones in the next 60 days</CardDescription>
          </CardHeader>
          <CardContent>
            {reminders.celebrations.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                No upcoming birthdays or anniversaries in the next 60 days.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reminders.celebrations.map((c) => (
                  <div
                    key={`${c.type}-${c.employeeId}`}
                    className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                          c.type === "BIRTHDAY"
                            ? "bg-pink-50 text-pink-600"
                            : "bg-indigo-50 text-indigo-600"
                        }`}
                      >
                        {c.type === "BIRTHDAY" ? (
                          <Cake className="h-4 w-4" />
                        ) : (
                          <PartyPopper className="h-4 w-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900">{c.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {c.type === "BIRTHDAY"
                            ? `Birthday · ${c.departmentName}`
                            : `${c.yearsCompleted} Year Anniversary · ${c.departmentName}`}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {c.daysUntil === 0
                        ? "Today!"
                        : c.daysUntil === 1
                        ? "Tomorrow"
                        : `${c.dateLabel} (${c.daysUntil}d)`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="h-4 w-4 text-amber-600" />
              HR Compliance & Policy Reminders
            </CardTitle>
            <CardDescription>
              Probation reviews, contract renewals, and Section 148 15-day settlement deadlines
            </CardDescription>
          </CardHeader>
          <CardContent>
            {reminders.alerts.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                All compliance timelines are on track.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {reminders.alerts.map((al) => (
                  <Link
                    key={al.id}
                    href={al.href}
                    className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 hover:bg-slate-50/70 rounded px-1"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">{al.title}</p>
                      <p className="text-xs text-slate-500">{al.subtitle}</p>
                    </div>
                    <span
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        al.daysUntil <= 3
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {al.daysUntil < 0
                        ? `${Math.abs(al.daysUntil)}d overdue`
                        : al.daysUntil === 0
                        ? "Due today"
                        : `In ${al.daysUntil}d`}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Activity Feed: Recent Leave Requests + Today's Check-in Feed */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Leave Requests</CardTitle>
              <CardDescription>Latest time-off submissions and decisions</CardDescription>
            </div>
            <Link
              href="/leaves"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentLeaveRequests.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">No leave requests yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.recentLeaveRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {req.employee.fullName}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          · {req.leaveType.name}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDisplayDate(req.startDate)} – {formatDisplayDate(req.endDate)} (
                        {req.businessDays}d)
                      </p>
                    </div>
                    <LeaveStatusBadge status={req.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Today&apos;s Check-In Feed</CardTitle>
              <CardDescription>Real-time team attendance activity</CardDescription>
            </div>
            <Link
              href="/attendance"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
            >
              Attendance log <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {data.todaysCheckIns.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No check-ins recorded yet today.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.todaysCheckIns.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {log.employee.fullName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {log.employee.designation} · {log.employee.department.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <Clock3 className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="font-medium">
                        {log.clockIn ? formatDisplayTime(log.clockIn) : "—"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
