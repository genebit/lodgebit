"use client";

// Responsive contract (guest residence page, "Availability"):
// - All widths: unit filter chips (only with 2+ units), then month grids of 7 square day
//   cells. Below md one month shows; from md two months sit side by side. Prev/next step one
//   month, from this month up to 12 months ahead. With under a week left in this month it
//   opens on next month.
// - A day is a NIGHT: a booking covers check-in up to the night before check-out, so the
//   check-out day is open for the next guest (as in the admin calendars).
// - "All units": open (tinted), some units taken (half tinted, half hatched), fully booked
//   (hatched, struck through). One unit: open or booked. Past days fade. Today gets the
//   brand orange ring.
// - Guest names and amounts never reach this component; only unit ids and dates do.

import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  getDaysInMonth,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface AvailabilityCalendarProps {
  units: { id: string; name: string }[];
  bookings: { unit_id: string; check_in: string; check_out: string }[];
  /** yyyy-MM-dd in the residence's time zone, computed on the server (no hydration drift). */
  today: string;
}

type DayState = "past" | "open" | "partial" | "full";

const MAX_OFFSET = 11;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function AvailabilityCalendar({ units, bookings, today }: AvailabilityCalendarProps) {
  const [unitId, setUnitId] = useState<string>("all");
  // Late in the month the current month is mostly past: open on next month instead (the
  // previous button still reaches this one). `today` comes from the server, so this is stable.
  const [offset, setOffset] = useState(() => {
    const t = parseISO(today);
    return getDaysInMonth(t) - t.getDate() < 7 ? 1 : 0;
  });

  // night (yyyy-MM-dd) -> unit ids booked that night
  const nights = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const b of bookings) {
      let d = parseISO(b.check_in);
      const end = parseISO(b.check_out);
      for (let guard = 0; d < end && guard < 400; guard++) {
        const key = format(d, "yyyy-MM-dd");
        if (!map.has(key)) map.set(key, new Set());
        map.get(key)!.add(b.unit_id);
        d = addDays(d, 1);
      }
    }
    return map;
  }, [bookings]);

  const stateOf = (key: string): DayState => {
    if (key < today) return "past";
    const taken = nights.get(key);
    if (!taken || taken.size === 0) return "open";
    if (unitId !== "all") return taken.has(unitId) ? "full" : "open";
    const count = units.filter((u) => taken.has(u.id)).length;
    if (count === 0) return "open";
    return count >= units.length ? "full" : "partial";
  };

  const base = startOfMonth(parseISO(today));
  const months = [addMonths(base, offset), addMonths(base, offset + 1)];
  const singleUnit = units.length <= 1 || unitId !== "all";

  return (
    <div className="flex flex-col gap-6">
      {units.length > 1 && (
        <div role="group" aria-label="Show availability for" className="flex flex-wrap gap-2">
          {[{ id: "all", name: "All units" }, ...units].map((u) => (
            <button
              key={u.id}
              type="button"
              aria-pressed={unitId === u.id}
              onClick={() => setUnitId(u.id)}
              className={cn(
                "pub-press h-10 rounded-full border px-4 text-sm font-semibold transition-colors",
                unitId === u.id
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-[color:var(--pub-line-strong)] text-foreground hover:border-[color:var(--color-accent)]",
              )}
            >
              {u.name}
            </button>
          ))}
        </div>
      )}

      <div className="rounded-[28px] bg-card p-4 shadow-[0_1px_0_var(--color-border),0_18px_40px_-28px_rgb(var(--pub-shadow)/0.45)] sm:p-6 lg:p-8">
        <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
          {months.map((month, i) => (
            <MonthGrid
              key={month.toISOString()}
              month={month}
              today={today}
              stateOf={stateOf}
              className={i === 1 ? "hidden md:block" : undefined}
              nav={
                <div className={cn("flex gap-2", i === 0 && "md:hidden")}>
                  <NavButton dir="prev" disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - 1))} />
                  <NavButton
                    dir="next"
                    disabled={offset >= MAX_OFFSET}
                    onClick={() => setOffset((o) => Math.min(MAX_OFFSET, o + 1))}
                  />
                </div>
              }
            />
          ))}
        </div>

        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-5 text-sm text-muted-foreground">
          <Legend state="open" label="Open" />
          {!singleUnit && <Legend state="partial" label="Some units taken" />}
          <Legend state="full" label={singleUnit ? "Booked" : "Fully booked"} />
        </ul>
      </div>
    </div>
  );
}

function MonthGrid({
  month,
  today,
  stateOf,
  nav,
  className,
}: {
  month: Date;
  today: string;
  stateOf: (key: string) => DayState;
  nav: React.ReactNode;
  className?: string;
}) {
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });

  return (
    <section className={className} aria-label={format(month, "MMMM yyyy")}>
      <div className="mb-4 flex h-10 items-center justify-between">
        <h3 className="font-display text-xl" aria-live="polite">
          {format(month, "MMMM")} <span className="font-normal text-muted-foreground">{format(month, "yyyy")}</span>
        </h3>
        {nav}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="presentation">
        {WEEKDAYS.map((d) => (
          <span key={d} className="pb-2 text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
            {d.slice(0, 1)}
            <span className="hidden sm:inline">{d.slice(1)}</span>
          </span>
        ))}
        {days.map((day) => {
          if (!isSameMonth(day, month)) return <span key={day.toISOString()} aria-hidden="true" />;
          const key = format(day, "yyyy-MM-dd");
          const state = stateOf(key);
          const isToday = key === today;
          return (
            <span
              key={key}
              role="img"
              aria-label={`${format(day, "EEEE, MMMM d")}: ${LABEL[state]}${isToday ? ", today" : ""}`}
              data-state={state}
              className={cn(
                "pub-day relative grid aspect-square place-items-center rounded-[12px] text-sm font-medium tabular-nums sm:text-[0.95rem]",
                isToday && "outline-2 outline-offset-1 outline-[color:var(--lb-orange)]",
              )}
            >
              <span className={cn(state === "full" && "line-through decoration-1")}>{format(day, "d")}</span>
            </span>
          );
        })}
      </div>
    </section>
  );
}

const LABEL: Record<DayState, string> = {
  past: "past",
  open: "open",
  partial: "some units taken",
  full: "fully booked",
};

function Legend({ state, label }: { state: DayState; label: string }) {
  return (
    <li className="inline-flex items-center gap-2">
      <span data-state={state} className="pub-day h-4 w-4 rounded-[5px]" aria-hidden="true" />
      {label}
    </li>
  );
}

function NavButton({ dir, disabled, onClick }: { dir: "prev" | "next"; disabled: boolean; onClick: () => void }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "prev" ? "Previous month" : "Next month"}
      className="pub-press grid h-10 w-10 place-items-center rounded-full border border-[color:var(--pub-line-strong)] transition-colors hover:border-[color:var(--color-accent)] hover:text-[color:var(--color-accent)] disabled:pointer-events-none disabled:opacity-35"
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  );
}
