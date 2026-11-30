/**
 * Booked-night arithmetic for a unit. Dates are "yyyy-MM-dd" strings. A stay occupies its
 * nights: every day from check-in up to, but not including, check-out. So back-to-back stays
 * are allowed: one guest may check in on the day another checks out.
 */

export interface BookedRange {
  /** Check-in date. */
  start: string;
  /** Check-out date (exclusive: that night is free). */
  end: string;
  /** Who stays, for showing who occupies booked days. */
  guest?: string;
  /** Booking status (pending, confirmed, completed). */
  status?: string;
}

export const OVERLAP_MESSAGE = "These dates overlap another booking for this unit.";

/** "yyyy-MM-dd" for a local Date. */
export function toYmd(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

export function addDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return toYmd(new Date(y, m - 1, d + days));
}

/** Every booked night across `ranges`. */
export function bookedNights(ranges: BookedRange[]): Set<string> {
  const nights = new Set<string>();
  for (const { start, end } of ranges) {
    for (let day = start; day < end; day = addDays(day, 1)) nights.add(day);
  }
  return nights;
}

/** Whether a stay from `start` to `end` (check-out) would sleep on any booked night. */
export function overlapsBooked(start: string, end: string, nights: Set<string>): boolean {
  if (!start || !end || nights.size === 0) return false;
  for (let day = start; day < end; day = addDays(day, 1)) {
    if (nights.has(day)) return true;
  }
  return false;
}

/**
 * Whether a day can be picked on the stay calendar, by the step of the pick.
 * - No check-in picked yet (`anchor` null): the day must be a free night (a check-in).
 *   Another guest's check-out day is fine; their stay ends that morning.
 * - Check-in picked (`anchor`): the anchor itself (picking it again cancels), or a check-out
 *   that keeps every night of the stay free: after the anchor up to the morning of the next
 *   booked night, or, for a reverse pick (the calendar swaps the two), back to the night
 *   after the previous booked night.
 */
export function isSelectableStayDay(ymd: string, nights: Set<string>, anchor: string | null): boolean {
  if (nights.size === 0) return true;
  if (anchor === null) return !nights.has(ymd);
  if (ymd === anchor) return true;
  if (ymd > anchor) {
    for (let day = anchor; day < ymd; day = addDays(day, 1)) if (nights.has(day)) return false;
    return true;
  }
  for (let day = ymd; day < anchor; day = addDays(day, 1)) if (nights.has(day)) return false;
  return true;
}
