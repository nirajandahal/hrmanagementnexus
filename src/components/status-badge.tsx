import { Badge } from "@/components/ui/badge";
import { AttendanceStatus, EmploymentStatus, LeaveRequestStatus, Role } from "@prisma/client";

export function RoleBadge({ role }: { role: Role }) {
  if (role === Role.SUPER_ADMIN) {
    return <Badge variant="default">HR Admin</Badge>;
  }
  if (role === Role.MANAGER) {
    return <Badge variant="warning">Manager</Badge>;
  }
  return <Badge variant="secondary">Employee</Badge>;
}

export function EmploymentStatusBadge({ status }: { status: EmploymentStatus }) {
  if (status === EmploymentStatus.ACTIVE) {
    return <Badge variant="success">Active</Badge>;
  }
  if (status === EmploymentStatus.ON_LEAVE) {
    return <Badge variant="warning">On Leave</Badge>;
  }
  return <Badge variant="destructive">Terminated</Badge>;
}

export function LeaveStatusBadge({ status }: { status: LeaveRequestStatus }) {
  if (status === LeaveRequestStatus.APPROVED) {
    return <Badge variant="success">Approved</Badge>;
  }
  if (status === LeaveRequestStatus.MANAGER_APPROVED) {
    return <Badge variant="default">Mgr Approved</Badge>;
  }
  if (status === LeaveRequestStatus.PENDING) {
    return <Badge variant="warning">Pending</Badge>;
  }
  if (status === LeaveRequestStatus.REJECTED) {
    return <Badge variant="destructive">Rejected</Badge>;
  }
  return <Badge variant="secondary">Cancelled</Badge>;
}

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  if (status === AttendanceStatus.PRESENT) {
    return <Badge variant="success">Present</Badge>;
  }
  if (status === AttendanceStatus.HALF_DAY) {
    return <Badge variant="warning">Half Day</Badge>;
  }
  if (status === AttendanceStatus.ON_LEAVE) {
    return <Badge variant="default">On Leave</Badge>;
  }
  return <Badge variant="destructive">Absent</Badge>;
}
