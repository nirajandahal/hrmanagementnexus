"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Role } from "@prisma/client";
import {
  Award,
  Banknote,
  BriefcaseBusiness,
  Building,
  Building2,
  CalendarDays,
  Clock,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserCheck,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";
import { RoleBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";

interface AppShellProps {
  user: {
    name: string;
    email: string;
    role: Role;
    employeeCode: string | null;
    employeeId: string | null;
  };
  activeCompanyName?: string;
  children: React.ReactNode;
}

export function AppShell({ user, activeCompanyName, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    roles: Role[] | null;
  }> = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: null },
    { href: "/ess", label: "Self-Service (ESS)", icon: UserCheck, roles: null },
    { href: "/employees", label: "Employee Directory", icon: Users, roles: null },
    { href: "/attendance", label: "Attendance & Shifts", icon: Clock, roles: null },
    { href: "/leaves", label: "Leave Management", icon: CalendarDays, roles: null },
    { href: "/performance", label: "Performance", icon: Award, roles: null },
    { href: "/separations", label: "Separations", icon: UserMinus, roles: null },
    {
      href: "/recruitment",
      label: "Recruitment",
      icon: BriefcaseBusiness,
      roles: [Role.SUPER_ADMIN, Role.MANAGER],
    },
    { href: "/payroll", label: "Payroll & SSF", icon: Banknote, roles: [Role.SUPER_ADMIN] },
    { href: "/organization", label: "Organization", icon: Building, roles: [Role.SUPER_ADMIN] },
    {
      href: "/policies",
      label: "Holidays & Policies",
      icon: FileCheck2,
      roles: [Role.SUPER_ADMIN],
    },
    { href: "/settings", label: "Settings", icon: Settings, roles: null },
  ];
  const visibleNavItems = navItems.filter((item) => !item.roles || item.roles.includes(user.role));

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-white">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex h-16 shrink-0 items-center gap-2.5 border-b border-slate-200/80 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Building2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-slate-900">Nexus HRMS</p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              {activeCompanyName || "People Operations"}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-blue-50/90 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-blue-600" : "text-slate-400")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="shrink-0 border-t border-slate-200/80 p-3">
        <div className="mb-2 flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
            {getInitials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <RoleBadge role={user.role} />
              {user.employeeCode && (
                <span className="text-[11px] text-slate-400">{user.employeeCode}</span>
              )}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          className="w-full justify-start gap-2.5 text-slate-600 hover:text-rose-600"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/90 bg-white lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 border-r border-slate-200 bg-white shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
              {activeCompanyName ? `${activeCompanyName} Workspace` : "Workspace"}
            </span>
          </div>

          <div className="flex items-center gap-4">
            {user.role === Role.SUPER_ADMIN && (
              <Link
                href="/organization"
                className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 sm:inline-flex"
              >
                Switch / Manage Company
              </Link>
            )}
            {user.employeeId && (
              <Link
                href={`/employees/${user.employeeId}`}
                className="text-xs font-medium text-slate-600 hover:text-blue-600"
              >
                My Profile
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
