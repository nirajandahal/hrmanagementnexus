import { formatUtcDateIso, addUtcDays, toUtcDateOnly } from "@/lib/date";

export interface BusinessDayBreakdown {
  totalCalendarDays: number;
  weekendDays: number;
  holidayDates: string[];
  businessDays: number;
}

export interface BusinessDayOptions {
  /** 0=Sun..6=Sat. Defaults to [0, 6] for international or [6] for Nepal weekly holiday */
  weeklyHolidayDays?: number[];
  isHalfDay?: boolean;
}

/**
 * Calculates business days between startDate and endDate (inclusive),
 * excluding configured weekly holidays and dates matching PublicHoliday records.
 */
export function calculateBusinessDays(
  startDate: Date,
  endDate: Date,
  publicHolidayDates: Date[],
  options?: BusinessDayOptions
): BusinessDayBreakdown {
  const start = toUtcDateOnly(startDate);
  const end = toUtcDateOnly(endDate);

  if (end < start) {
    return {
      totalCalendarDays: 0,
      weekendDays: 0,
      holidayDates: [],
      businessDays: 0,
    };
  }

  const holidaySet = new Set(publicHolidayDates.map((d) => formatUtcDateIso(toUtcDateOnly(d))));
  const weeklyOff = new Set(options?.weeklyHolidayDays ?? [0, 6]);

  let totalCalendarDays = 0;
  let weekendDays = 0;
  const holidayDates: string[] = [];
  let businessDays = 0;

  let cursor = start;
  while (cursor <= end) {
    totalCalendarDays += 1;
    const dayOfWeek = cursor.getUTCDay();
    const iso = formatUtcDateIso(cursor);

    if (weeklyOff.has(dayOfWeek)) {
      weekendDays += 1;
    } else if (holidaySet.has(iso)) {
      holidayDates.push(iso);
    } else {
      businessDays += 1;
    }

    cursor = addUtcDays(cursor, 1);
  }

  if (options?.isHalfDay && businessDays >= 1) {
    businessDays = 0.5;
  }

  return {
    totalCalendarDays,
    weekendDays,
    holidayDates,
    businessDays,
  };
}
