"use client";

// Responsive contract: the date range input is full width; the two time inputs share one
// row (two equal columns) at every width, which fits 390.

import { DateRangeInput, type DateRange } from "@astryxdesign/core/DateRangeInput";
import { TimeInput, type ISOTimeString } from "@astryxdesign/core/TimeInput";

const DEFAULT_CHECK_IN_TIME = "14:00";
const DEFAULT_CHECK_OUT_TIME = "12:00";

interface CheckInOutInputProps {
  /** "yyyy-MM-dd'T'HH:mm" (or "yyyy-MM-dd", or "") — same contract as the old DateRangePicker. */
  checkIn: string;
  checkOut: string;
  onChangeCheckIn: (value: string) => void;
  onChangeCheckOut: (value: string) => void;
  error?: string;
  isDisabled?: boolean;
}

function datePart(iso: string): string {
  return iso ? iso.slice(0, 10) : "";
}

function timePart(iso: string, fallback: string): string {
  const t = iso.length >= 16 ? iso.slice(11, 16) : "";
  return /^\d{2}:\d{2}$/.test(t) ? t : fallback;
}

/**
 * Check-in / check-out picker: an Astryx DateRangeInput for the stay plus a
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
}: CheckInOutInputProps) {
  const startDate = datePart(checkIn);
  const endDate = datePart(checkOut);
  const checkInTime = timePart(checkIn, DEFAULT_CHECK_IN_TIME);
  const checkOutTime = timePart(checkOut, DEFAULT_CHECK_OUT_TIME);

  const range: DateRange | null =
    startDate && endDate ? ({ start: startDate, end: endDate } as DateRange) : null;

  function handleRangeChange(next: DateRange | null) {
    if (!next) {
      onChangeCheckIn("");
      onChangeCheckOut("");
      return;
    }
    onChangeCheckIn(`${next.start}T${checkInTime}`);
    onChangeCheckOut(`${next.end}T${checkOutTime}`);
  }

  return (
    <div className="space-y-3">
      <DateRangeInput
        label="Check-in & Check-out"
        isRequired
        width="100%"
        value={range}
        onChange={handleRangeChange}
        minRangeSpan={2}
        isDisabled={isDisabled}
        status={error ? { type: "error", message: error } : undefined}
      />
      <div className="grid grid-cols-2 gap-3">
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
    </div>
  );
}
