"use client";

// Responsive contract: an inline month calendar (one month; two side by side once the
// container is at least TWO_MONTH_MIN_WIDTH wide), centered in a bordered panel. Below it,
// two equal columns at every width (fits 390): check-in date + time, check-out date + time.
// A nights count and a "Clear dates" action sit under the columns.
// Booked nights (`bookedNights`, the unit's other stays; a stay's nights run from check-in up
// to the day before check-out): before a check-in is picked, booked nights are disabled
// (another guest's check-out day stays open); after it, only check-out days that keep every
// night free stay open, up to the morning of the next booked night. A status line above the
// calendar says whether booked days are loading, failed, or shown, and a range that still
// sleeps on a booked night (say the unit changed afterwards) shows an overlap error.
// Who occupies them: under the calendar, a list of the other stays that fall in the months on
// screen (guest, dates, nights, status), following the calendar as it pages. Day cells cannot
// carry names (Astryx Calendar has no per-day rendering), and a list also works on touch.

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, type DateRange } from "@astryxdesign/core/Calendar";
import { TimeInput, type ISOTimeString } from "@astryxdesign/core/TimeInput";
import { FieldStatus } from "@astryxdesign/core/FieldStatus";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { Banner } from "@astryxdesign/core/Banner";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { OVERLAP_MESSAGE, addDays, isSelectableStayDay, overlapsBooked, toYmd, type BookedRange } from "@/lib/booked-dates";
import { StatusBadge } from "@/components/admin/StatusBadge";

const DEFAULT_CHECK_IN_TIME = "14:00";
const DEFAULT_CHECK_OUT_TIME = "12:00";
/** Container width (px) from which two months fit side by side. */
const TWO_MONTH_MIN_WIDTH = 600;

interface CheckInOutInputProps {
  /** "yyyy-MM-dd'T'HH:mm" (or "yyyy-MM-dd", or "") — same contract as the old DateRangePicker. */
  checkIn: string;
  checkOut: string;
  onChangeCheckIn: (value: string) => void;
  onChangeCheckOut: (value: string) => void;
  error?: string;
  isDisabled?: boolean;
  /** Nights already booked for the selected unit (other stays). */
  bookedNights?: Set<string>;
  /** The unit's other stays, with guest and status, listed under the calendar. */
  bookedStays?: BookedRange[];
  /** "none": no unit picked yet; otherwise the state of the booked-days fetch. */
  bookedStatus?: "none" | "loading" | "error" | "ready";
}

function datePart(iso: string): string {
  return iso ? iso.slice(0, 10) : "";
}

function timePart(iso: string, fallback: string): string {
  const t = iso.length >= 16 ? iso.slice(11, 16) : "";
  return /^\d{2}:\d{2}$/.test(t) ? t : fallback;
}

function toLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDay(ymd: string): string {
  return toLocalDate(ymd).toLocaleDateString("en-PH", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function nightsBetween(start: string, end: string): number {
  return Math.round((toLocalDate(end).getTime() - toLocalDate(start).getTime()) / 86_400_000);
}

/** Tracks an element's width so the calendar can show two months when there is room. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Check-in / check-out picker: an inline Astryx Calendar in range mode for the stay plus a
 * TimeInput for each end (native time wheel on touch devices). Emits the same
 * "yyyy-MM-dd'T'HH:mm" strings the booking form already validates and posts.
 */
export function CheckInOutInput({
  checkIn,
  checkOut,
  onChangeCheckIn,
  onChangeCheckOut,
  error,
  isDisabled,
  bookedNights,
  bookedStays,
  bookedStatus = "none",
}: CheckInOutInputProps) {
  const [panelRef, panelWidth] = useWidth<HTMLDivElement>();
  const startDate = datePart(checkIn);
  const endDate = datePart(checkOut);
  const checkInTime = timePart(checkIn, DEFAULT_CHECK_IN_TIME);
  const checkOutTime = timePart(checkOut, DEFAULT_CHECK_OUT_TIME);

  const range: DateRange | null =
    startDate && endDate ? ({ start: startDate, end: endDate } as DateRange) : null;
  const nights = range ? nightsBetween(startDate, endDate) : 0;

  // The check-in picked so far (the Calendar's in-progress range start). The Calendar does not
  // report it, so it is mirrored from the clicks: the first click on an enabled day starts a
  // range, a second click completes it (or, on the same day, cancels it), Escape cancels.
  const [anchor, setAnchor] = useState<string | null>(null);
  function trackDayClick(e: React.MouseEvent<HTMLDivElement>) {
    const day = (e.target as HTMLElement).closest<HTMLElement>("[data-date]");
    if (!day || day.getAttribute("aria-disabled") === "true" || (day as HTMLButtonElement).disabled) return;
    const date = day.getAttribute("data-date");
    if (!date) return;
    setAnchor((prev) => (prev === null ? date : null));
  }

  // Booked nights: before a check-in is picked only free nights are open; after it, only
  // check-out days that keep every night of the stay free (see isSelectableStayDay).
  const dateConstraints = useMemo(
    () =>
      bookedNights && bookedNights.size > 0
        ? [(date: Date) => isSelectableStayDay(toYmd(date), bookedNights, anchor)]
        : [],
    [bookedNights, anchor],
  );
  // The first month on screen (the Calendar opens on the selected start, else today) and how
  // many months show, to list the stays that fall in view.
  const [focusDate, setFocusDate] = useState(() => startDate || toYmd(new Date()));
  const monthsShown = panelWidth >= TWO_MONTH_MIN_WIDTH ? 2 : 1;
  const viewStart = `${focusDate.slice(0, 7)}-01`;
  const viewEnd = monthStartAfter(viewStart, monthsShown);
  const staysInView = (bookedStays ?? [])
    .filter((stay) => stay.start < viewEnd && stay.end > viewStart)
    .sort((a, b) => a.start.localeCompare(b.start));

  const overlap = !!bookedNights && overlapsBooked(startDate, endDate, bookedNights);
  const shownError = error ?? (overlap ? OVERLAP_MESSAGE : undefined);

  function handleRangeChange(next: DateRange) {
    setAnchor(null);
    onChangeCheckIn(`${next.start}T${checkInTime}`);
    onChangeCheckOut(`${next.end}T${checkOutTime}`);
  }

  function clearDates() {
    setAnchor(null);
    onChangeCheckIn("");
    onChangeCheckOut("");
  }

  return (
    <div className="flex flex-col gap-4">
      <BookedDaysStatus status={bookedStatus} count={bookedNights?.size ?? 0} />
      <div
        ref={panelRef}
        className="flex justify-center overflow-x-auto rounded-lg border border-border p-3"
        aria-disabled={isDisabled || undefined}
        onClickCapture={trackDayClick}
        onKeyDownCapture={(e) => {
          if (e.key === "Escape") setAnchor(null);
        }}
      >
        <Calendar
          mode="range"
          aria-label="Stay dates: pick the check-in day, then the check-out day"
          value={range}
          onChange={handleRangeChange}
          minRangeSpan={2}
          dateConstraints={dateConstraints}
          numberOfMonths={monthsShown}
          hasVariableRowCount
          onFocusDateChange={setFocusDate}
        />
      </div>
      {bookedStatus === "ready" && (bookedNights?.size ?? 0) > 0 && (
        <StaysInView stays={staysInView} viewStart={viewStart} monthsShown={monthsShown} />
      )}
      {shownError && (
        <div className="ui-enter">
          <FieldStatus type="error" variant="detached" message={shownError} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <StayEnd label="Check-in" date={startDate} />
        <StayEnd label="Check-out" date={endDate} />
        <TimeInput
          label="Check-in time"
          width="100%"
          hourFormat="12h"
          value={checkInTime as ISOTimeString}
          isDisabled={isDisabled || !startDate}
          disabledMessage="Pick the dates first"
          onChange={(t) => startDate && onChangeCheckIn(`${startDate}T${t ?? DEFAULT_CHECK_IN_TIME}`)}
        />
        <TimeInput
          label="Check-out time"
          width="100%"
          hourFormat="12h"
          value={checkOutTime as ISOTimeString}
          isDisabled={isDisabled || !endDate}
          disabledMessage="Pick the dates first"
          onChange={(t) => endDate && onChangeCheckOut(`${endDate}T${t ?? DEFAULT_CHECK_OUT_TIME}`)}
        />
      </div>

      {range && (
        <div className="ui-enter flex items-center justify-between gap-3">
          <Text weight="medium">
            {nights} {nights === 1 ? "night" : "nights"}
          </Text>
          <Button type="button" variant="ghost" size="sm" label="Clear dates" onClick={clearDates} isDisabled={isDisabled} />
        </div>
      )}
    </div>
  );
}

/** The first day of the month `months` after the month starting `monthStart`. */
function monthStartAfter(monthStart: string, months: number): string {
  const [y, m] = monthStart.split("-").map(Number);
  return toYmd(new Date(y, m - 1 + months, 1));
}

function formatShort(ymd: string, withYear: boolean): string {
  return toLocalDate(ymd).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

/** The other stays in the months on screen: who occupies the greyed-out days. */
function StaysInView({ stays, viewStart, monthsShown }: { stays: BookedRange[]; viewStart: string; monthsShown: number }) {
  const months = Array.from({ length: monthsShown }, (_, i) =>
    toLocalDate(monthStartAfter(viewStart, i)).toLocaleDateString("en-PH", { month: "long" }),
  ).join(" and ");
  return (
    <section aria-label={`Booked in ${months}`} className="ui-enter flex flex-col gap-2">
      <Text size="sm" weight="semibold" display="block">
        Booked in {months}
      </Text>
      {stays.length === 0 ? (
        <Text size="sm" color="secondary" display="block">
          No other stays for this unit in these months.
        </Text>
      ) : (
        <ul className="flex max-h-60 flex-col divide-y divide-border overflow-y-auto overscroll-contain rounded-lg border border-border">
          {stays.map((stay) => {
            const nights = nightsBetween(stay.start, stay.end);
            const crossesYear = stay.start.slice(0, 4) !== stay.end.slice(0, 4);
            // The last night is the day before check-out, which is what the greyed days show.
            const lastNight = addDays(stay.end, -1);
            return (
              <li key={`${stay.start}-${stay.guest}`} className="flex items-center gap-3 px-3 py-2.5">
                <span className="flex min-w-0 flex-1 flex-col">
                  <Text weight="medium" display="block" maxLines={1}>
                    {stay.guest ?? "Guest"}
                  </Text>
                  <Text size="sm" color="secondary" display="block">
                    {formatShort(stay.start, crossesYear)} to {formatShort(stay.end, true)}
                    {" · "}
                    {nights} {nights === 1 ? "night" : "nights"}
                  </Text>
                  <span className="sr-only">Nights booked through {formatShort(lastNight, true)}.</span>
                </span>
                {stay.status && <StatusBadge kind="booking" value={stay.status} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** One line above the calendar about the unit's booked days. */
function BookedDaysStatus({ status, count }: { status: NonNullable<CheckInOutInputProps["bookedStatus"]>; count: number }) {
  if (status === "none") {
    return (
      <Text size="sm" color="secondary" display="block">
        Choose a unit on the Guest step to see which days are already booked.
      </Text>
    );
  }
  if (status === "loading") {
    return (
      <div role="status" aria-busy="true" aria-label="Loading booked days" className="w-3/5 max-w-[260px]">
        <Skeleton height={16} />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="ui-enter">
        <Banner
          status="error"
          title="Could not load booked days"
          description="You can still pick dates; saving checks for overlaps."
        />
      </div>
    );
  }
  return (
    <Text size="sm" color="secondary" display="block">
      {count > 0
        ? "Greyed-out days are nights already booked for this unit. After you pick a check-in, you can check out up to the morning of the next booking."
        : "This unit has no other bookings."}
    </Text>
  );
}

/** One end of the stay: a small label over the picked day, or a prompt when none is picked. */
function StayEnd({ label, date }: { label: string; date: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5" aria-live="polite">
      <Text size="sm" color="secondary">
        {label}
      </Text>
      <Text weight="semibold" color={date ? "primary" : "placeholder"}>
        {date ? formatDay(date) : "Not set"}
      </Text>
    </div>
  );
}
