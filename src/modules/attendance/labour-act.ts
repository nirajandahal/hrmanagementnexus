export interface ShiftRuleConfig {
  startTime: string; // "09:00"
  endTime: string; // "17:30"
  breakMinutes: number; // 30 mins mandatory after 5 continuous hrs
  graceLateMinutes: number; // 15 mins
  normalDailyMinutes: number; // 480 (8 hrs)
  maxWeeklyMinutes: number; // 2880 (48 hrs)
  maxDailyOvertimeMinutes: number; // 240 (4 hrs)
  maxWeeklyOvertimeMinutes: number; // 1440 (24 hrs)
  overtimeMultiplier: number; // 1.5x
}

export const NEPAL_DEFAULT_SHIFT: ShiftRuleConfig = {
  startTime: "09:00",
  endTime: "17:30",
  breakMinutes: 30,
  graceLateMinutes: 15,
  normalDailyMinutes: 480,
  maxWeeklyMinutes: 2880,
  maxDailyOvertimeMinutes: 240,
  maxWeeklyOvertimeMinutes: 1440,
  overtimeMultiplier: 1.5,
};

function combineUtcDateAndTime(dateOnly: Date, hhmm: string): Date {
  const [hh, mm] = hhmm.split(":").map((n) => Number(n) || 0);
  return new Date(
    Date.UTC(
      dateOnly.getUTCFullYear(),
      dateOnly.getUTCMonth(),
      dateOnly.getUTCDate(),
      hh,
      mm,
      0,
      0
    )
  );
}

export interface LabourActAttendanceMetrics {
  rawMinutes: number;
  breakMinutes: number;
  totalMinutes: number;
  lateMinutes: number;
  earlyDepartureMinutes: number;
  overtimeMinutes: number;
  status: "PRESENT" | "HALF_DAY";
}

/**
 * Evaluates Nepal Labour Act 2074 daily attendance metrics:
 * - Half-hour (30 min) rest break after 5 continuous working hours (> 300 mins)
 * - Normal daily hours cap: 8 hours (480 mins)
 * - Overtime cap: maximum 4 hours daily (240 mins), subject to weekly 24-hour cap
 */
export function calculateLabourActAttendance(
  dateOnly: Date,
  clockIn: Date,
  clockOut: Date,
  shift: ShiftRuleConfig = NEPAL_DEFAULT_SHIFT,
  weeklyOvertimeAlreadyUsed = 0
): LabourActAttendanceMetrics {
  const rawMinutes = Math.max(1, Math.round((clockOut.getTime() - clockIn.getTime()) / 60000));

  // Mandatory 30-min rest interval after 5 continuous hours (300 minutes)
  const breakMinutes = rawMinutes > 300 ? shift.breakMinutes : 0;
  const totalMinutes = Math.max(1, rawMinutes - breakMinutes);

  const shiftStart = combineUtcDateAndTime(dateOnly, shift.startTime);
  const shiftEnd = combineUtcDateAndTime(dateOnly, shift.endTime);

  const lateRaw = Math.round((clockIn.getTime() - shiftStart.getTime()) / 60000);
  const lateMinutes = lateRaw > shift.graceLateMinutes ? lateRaw : 0;

  const earlyRaw = Math.round((shiftEnd.getTime() - clockOut.getTime()) / 60000);
  const earlyDepartureMinutes = earlyRaw > 0 ? earlyRaw : 0;

  const rawOvertime = Math.max(0, totalMinutes - shift.normalDailyMinutes);
  const remainingWeeklyOtQuota = Math.max(
    0,
    shift.maxWeeklyOvertimeMinutes - weeklyOvertimeAlreadyUsed
  );
  const overtimeMinutes = Math.min(
    rawOvertime,
    shift.maxDailyOvertimeMinutes,
    remainingWeeklyOtQuota
  );

  const status = totalMinutes < 240 ? "HALF_DAY" : "PRESENT";

  return {
    rawMinutes,
    breakMinutes,
    totalMinutes,
    lateMinutes,
    earlyDepartureMinutes,
    overtimeMinutes,
    status,
  };
}
