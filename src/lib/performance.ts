/**
 * Period performance for the shareable story image (`/api/share/performance`). Same period
 * rules as the dashboard: a booking belongs to a period by its check-in, cancelled bookings
 * are left out. Nights count the booked nights that fall inside the period.
 */

export type Period = "week" | "month" | "year" | "all";

export const PERIODS: Period[] = ["week", "month", "year", "all"];

export function parsePeriod(value: string | null | undefined): Period {
  return PERIODS.includes(value as Period) ? (value as Period) : "month";
}

export interface PerformanceBooking {
  check_in: string;
  check_out: string;
  status: string;
  total_amount: number | null;
  pax: number | null;
}

/** One day of the image's mini calendar. */
export interface CalendarDay {
  date: string;
  /** Day of the month. */
  day: number;
  /** Share of units booked that night, 0 to 1. */
  fill: number;
}

/**
 * The mini calendar of booked days. week: the 7 days, Monday first. month: the month grid,
 * Sunday first, with `leading` blank cells before the 1st. heatmap (year, all time): days in
 * Sunday-first week columns, `leading` blanks before the first day; a year shows Jan to Dec,
 * all time shows the last 52 weeks.
 */
export type PerformanceCalendar =
  | { kind: "week"; days: CalendarDay[] }
  | { kind: "month"; leading: number; days: CalendarDay[] }
  | { kind: "heatmap"; leading: number; days: CalendarDay[]; isLastYear: boolean };

export interface Performance {
  period: Period;
  /** e.g. "November 2026", "Nov 23 to 29, 2026", "2026", "All time". */
  label: string;
  bookings: number;
  nights: number;
  guests: number;
  revenue: number;
  /** The "trace": occupied units per day (week, month) or nights per month (year, all). */
  series: number[];
  calendar: PerformanceCalendar;
  /** Days in the calendar with at least one unit booked, and the days it covers. */
  bookedDays: number;
  calendarDays: number;
}

const DAY = 86_400_000;

function ymd(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function parseYmd(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** [start, end) of the period (end exclusive), in local dates. */
export function periodRange(period: Period, now: Date, earliest?: Date, latest?: Date): { start: Date; end: Date } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === "week") {
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    return { start: monday, end: addDays(monday, 7) };
  }
  if (period === "month") {
    return { start: new Date(today.getFullYear(), today.getMonth(), 1), end: new Date(today.getFullYear(), today.getMonth() + 1, 1) };
  }
  if (period === "year") {
    return { start: new Date(today.getFullYear(), 0, 1), end: new Date(today.getFullYear() + 1, 0, 1) };
  }
  // All time: from the first booking's month to the later of this month and the last stay's
  // month, so stays already booked ahead count (as they do in "This Year").
  const start = earliest ? new Date(earliest.getFullYear(), earliest.getMonth(), 1) : new Date(today.getFullYear(), 0, 1);
  const last = latest && latest > today ? latest : today;
  return { start, end: new Date(last.getFullYear(), last.getMonth() + 1, 1) };
}

function periodLabel(period: Period, start: Date, end: Date): string {
  if (period === "month") return start.toLocaleDateString("en-PH", { month: "long", year: "numeric" });
  if (period === "year") return String(start.getFullYear());
  if (period === "all") return "All time";
  const last = addDays(end, -1);
  const sameMonth = start.getMonth() === last.getMonth();
  const from = start.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  const to = sameMonth ? String(last.getDate()) : last.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
  return `${from} to ${to}, ${last.getFullYear()}`;
}

export function computePerformance(
  rows: PerformanceBooking[],
  unitCount: number,
  period: Period,
  now = new Date(),
): Performance {
  const live = rows.filter((b) => b.status !== "cancelled" && b.check_in && b.check_out);
  const earliest = live.reduce<Date | undefined>((min, b) => {
    const d = parseYmd(b.check_in);
    return !min || d < min ? d : min;
  }, undefined);
  const latest = live.reduce<Date | undefined>((max, b) => {
    const d = addDays(parseYmd(b.check_out), -1);
    return !max || d > max ? d : max;
  }, undefined);
  const { start, end } = periodRange(period, now, earliest, latest);
  const startKey = ymd(start);
  const endKey = ymd(end);

  const checkedIn = live.filter((b) => b.check_in.slice(0, 10) >= startKey && b.check_in.slice(0, 10) < endKey);

  // Booked units per day over all time (the all-time heatmap covers the last 52 weeks, which
  // can reach outside the period's own range).
  const perDayAll = new Map<string, number>();
  for (const b of live) {
    for (let d = parseYmd(b.check_in); d < parseYmd(b.check_out); d = addDays(d, 1)) {
      const key = ymd(d);
      perDayAll.set(key, (perDayAll.get(key) ?? 0) + 1);
    }
  }

  // Booked nights per day inside the period, from every live stay that overlaps it.
  const perDay = new Map<string, number>();
  for (const b of live) {
    const from = parseYmd(b.check_in) < start ? start : parseYmd(b.check_in);
    const to = parseYmd(b.check_out) > end ? end : parseYmd(b.check_out);
    for (let d = from; d < to; d = addDays(d, 1)) {
      const key = ymd(d);
      perDay.set(key, (perDay.get(key) ?? 0) + 1);
    }
  }
  const nights = [...perDay.values()].reduce((sum, n) => sum + n, 0);
  const days = Math.round((end.getTime() - start.getTime()) / DAY);

  let series: number[];
  if (period === "week" || period === "month") {
    series = Array.from({ length: days }, (_, i) => perDay.get(ymd(addDays(start, i))) ?? 0);
  } else {
    const months: number[] = [];
    for (let m = new Date(start); m < end; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
      const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
      let total = 0;
      for (let d = m; d < next; d = addDays(d, 1)) total += perDay.get(ymd(d)) ?? 0;
      months.push(total);
    }
    series = months.slice(-36);
  }

  // Mini calendar: week and month cover the period; year covers Jan to Dec; all time the last
  // 52 weeks (ending this week), since every day since the first booking would not fit.
  const units = Math.max(1, unitCount);
  const dayCell = (d: Date): CalendarDay => ({
    date: ymd(d),
    day: d.getDate(),
    fill: Math.min(1, (perDayAll.get(ymd(d)) ?? 0) / units),
  });
  const daysBetween = (a: Date, b: Date) => Array.from({ length: Math.round((b.getTime() - a.getTime()) / DAY) }, (_, i) => addDays(a, i));
  let calendar: PerformanceCalendar;
  if (period === "week") {
    calendar = { kind: "week", days: daysBetween(start, end).map(dayCell) };
  } else if (period === "month") {
    calendar = { kind: "month", leading: start.getDay(), days: daysBetween(start, end).map(dayCell) };
  } else {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const from = period === "year" ? start : addDays(addDays(today, -today.getDay()), -51 * 7);
    const to = period === "year" ? end : addDays(today, 7 - today.getDay());
    calendar = { kind: "heatmap", leading: from.getDay(), days: daysBetween(from, to).map(dayCell), isLastYear: period === "all" };
  }
  const bookedDays = calendar.days.filter((d) => d.fill > 0).length;

  return {
    period,
    label: periodLabel(period, start, end),
    bookings: checkedIn.length,
    nights,
    guests: checkedIn.reduce((sum, b) => sum + (b.pax ?? 0), 0),
    revenue: checkedIn.reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0),
    series,
    calendar,
    bookedDays,
    calendarDays: calendar.days.length,
  };
}
