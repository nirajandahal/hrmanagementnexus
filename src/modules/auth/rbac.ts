import { cache } from "react";
import { getServerSession } from "next-auth";
import { Role } from "@prisma/client";
import { authOptions } from "./auth-options";

export class AuthError extends Error {
  statusCode: number;
  constructor(message = "Authentication required", statusCode = 401) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

export class ForbiddenError extends Error {
  statusCode: number;
  constructor(message = "You do not have permission to perform this action", statusCode = 403) {
    super(message);
    this.name = "ForbiddenError";
    this.statusCode = statusCode;
  }
}

export interface SessionActor {
  userId: string;
  email: string;
  name: string;
  role: Role;
  employeeId: string | null;
  employeeCode: string | null;
  departmentId: string | null;
  organizationId: string | null;
}

export const getSessionActor = cache(async (): Promise<SessionActor | null> => {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return null;
  }

  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    employeeId: session.user.employeeId,
    employeeCode: session.user.employeeCode,
    departmentId: session.user.departmentId,
    organizationId: session.user.organizationId,
  };
});

export async function requireAuth(allowedRoles?: Role[]): Promise<SessionActor> {
  const actor = await getSessionActor();
  if (!actor) {
    throw new AuthError("Please sign in to continue.");
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(actor.role)) {
    throw new ForbiddenError("Insufficient role permissions.");
  }

  return actor;
}

export function isSuperAdmin(actor: SessionActor): boolean {
  return actor.role === Role.SUPER_ADMIN;
}

export function isManager(actor: SessionActor): boolean {
  return actor.role === Role.MANAGER;
}

export function canViewEmployeeSensitiveData(
  actor: SessionActor,
  targetEmployee: { id: string; managerId: string | null }
): boolean {
  if (actor.role === Role.SUPER_ADMIN) return true;
  if (actor.employeeId === targetEmployee.id) return true;
  if (actor.role === Role.MANAGER && targetEmployee.managerId === actor.employeeId) return true;
  return false;
}

export function canViewEmployeeSalary(actor: SessionActor, targetEmployeeId: string): boolean {
  return actor.role === Role.SUPER_ADMIN || actor.employeeId === targetEmployeeId;
}

export function canManageLeaveRequest(
  actor: SessionActor,
  targetEmployee: { id: string; managerId: string | null }
): boolean {
  if (actor.role === Role.SUPER_ADMIN) {
    return true;
  }
  if (actor.role === Role.MANAGER) {
    return targetEmployee.managerId === actor.employeeId && targetEmployee.id !== actor.employeeId;
  }
  return false;
}

export function canAccessDocument(actor: SessionActor, documentEmployeeId: string): boolean {
  if (actor.role === Role.SUPER_ADMIN) return true;
  return actor.employeeId === documentEmployeeId;
}
