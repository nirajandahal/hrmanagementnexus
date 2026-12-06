import { EmploymentStatus, Role, SeparationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getUtcToday } from "@/lib/date";
import { SessionActor } from "@/modules/auth/rbac";
import { resolveActiveOrganizationId } from "@/lib/company-context";

export interface CelebrationItem {
  employeeId: string;
  fullName: string;
  designation: string;
  departmentName: string;
  type: "BIRTHDAY" | "ANNIVERSARY";
  daysUntil: number;
  dateLabel: string;
  yearsCompleted?: number;
}

export interface HrComplianceAlert {
  id: string;
  category: "PROBATION" | "CONTRACT" | "SETTLEMENT_SEC148";
  title: string;
  subtitle: string;
  daysUntil: number;
  href: string;
}

function daysUntilNextOccurrence(eventDate: Date, todayUtc: Date): { daysUntil: number; nextDate: Date } {
  const year = todayUtc.getUTCFullYear();
  const month = eventDate.getUTCMonth();
  const day = eventDate.getUTCDate();

  let candidate = new Date(Date.UTC(year, month, day));
  if (candidate < todayUtc) {
    candidate = new Date(Date.UTC(year + 1, month, day));
  }

  const diffDays = Math.round((candidate.getTime() - todayUtc.getTime()) / 86400000);
  return { daysUntil: diffDays, nextDate: candidate };
}

export async function getUpcomingReminders(actor: SessionActor, lookaheadDays = 60) {
  const orgId = await resolveActiveOrganizationId(actor);
  const today = getUtcToday();

  const [employees, openSeparations] = await Promise.all([
    prisma.employeeProfile.findMany({
      where: {
        organizationId: orgId,
        status: { not: EmploymentStatus.TERMINATED },
      },
      select: {
        id: true,
        fullName: true,
        designation: true,
        dateOfBirth: true,
        joiningDate: true,
        probationEndDate: true,
        contractEndDate: true,
        managerId: true,
        department: { select: { name: true } },
      },
    }),
    actor.role === Role.SUPER_ADMIN
      ? prisma.separationRequest.findMany({
          where: {
            employee: { organizationId: orgId },
            status: { notIn: [SeparationStatus.SETTLED, SeparationStatus.REJECTED] },
            settlementDueDate: { not: null },
          },
          include: {
            employee: { select: { id: true, fullName: true, employeeCode: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const celebrations: CelebrationItem[] = [];
  const alerts: HrComplianceAlert[] = [];

  for (const emp of employees) {
    if (emp.dateOfBirth) {
      const { daysUntil, nextDate } = daysUntilNextOccurrence(emp.dateOfBirth, today);
      if (daysUntil <= lookaheadDays) {
        celebrations.push({
          employeeId: emp.id,
          fullName: emp.fullName,
          designation: emp.designation,
          departmentName: emp.department.name,
          type: "BIRTHDAY",
          daysUntil,
          dateLabel: new Intl.DateTimeFormat("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          }).format(nextDate),
        });
      }
    }

    const { daysUntil: annDays, nextDate: annDate } = daysUntilNextOccurrence(emp.joiningDate, today);
    const yearsCompleted = annDate.getUTCFullYear() - emp.joiningDate.getUTCFullYear();
    if (yearsCompleted >= 1 && annDays <= lookaheadDays) {
      celebrations.push({
        employeeId: emp.id,
        fullName: emp.fullName,
        designation: emp.designation,
        departmentName: emp.department.name,
        type: "ANNIVERSARY",
        daysUntil: annDays,
        yearsCompleted,
        dateLabel: new Intl.DateTimeFormat("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }).format(annDate),
      });
    }

    const canSeeHrAlert =
      actor.role === Role.SUPER_ADMIN ||
      (actor.role === Role.MANAGER && emp.managerId === actor.employeeId);

    if (canSeeHrAlert && emp.probationEndDate) {
      const diff = Math.round((emp.probationEndDate.getTime() - today.getTime()) / 86400000);
      if (diff >= -7 && diff <= 45) {
        alerts.push({
          id: `prob-${emp.id}`,
          category: "PROBATION",
          title: `Probation Review: ${emp.fullName}`,
          subtitle: `${emp.designation} · ${emp.department.name}`,
          daysUntil: diff,
          href: `/employees/${emp.id}`,
        });
      }
    }

    if (canSeeHrAlert && emp.contractEndDate) {
      const diff = Math.round((emp.contractEndDate.getTime() - today.getTime()) / 86400000);
      if (diff >= -7 && diff <= 45) {
        alerts.push({
          id: `cont-${emp.id}`,
          category: "CONTRACT",
          title: `Contract Renewal Due: ${emp.fullName}`,
          subtitle: `${emp.designation} · ${emp.department.name}`,
          daysUntil: diff,
          href: `/employees/${emp.id}`,
        });
      }
    }
  }

  for (const sep of openSeparations) {
    if (!sep.settlementDueDate) continue;
    const diff = Math.round((sep.settlementDueDate.getTime() - today.getTime()) / 86400000);
    alerts.push({
      id: `sep-${sep.id}`,
      category: "SETTLEMENT_SEC148",
      title: `Sec. 148 Settlement Due: ${sep.employee.fullName}`,
      subtitle: `${sep.employee.employeeCode} · 15-day statutory deadline`,
      daysUntil: diff,
      href: "/separations",
    });
  }

  celebrations.sort((a, b) => a.daysUntil - b.daysUntil);
  alerts.sort((a, b) => a.daysUntil - b.daysUntil);

  return {
    celebrations: celebrations.slice(0, 8),
    alerts: alerts.slice(0, 6),
  };
}
