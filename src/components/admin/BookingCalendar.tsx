"use client";

// Responsive contract (390 and 1280, no page-level horizontal scroll at 390):
// - Toolbar: status legend, then prev / Today / next (wraps on phones).
// - Below it, a horizontal, snap-scrolling strip of month cards (12 months back to 12 ahead).
//   The focused month is centered at full strength; neighbors peek in at the edges, dimmed,
//   slightly smaller and faded out by an edge mask. Swipe/scroll, the buttons, or tapping a
//   neighbor moves the focus. Month cards are 88% of the strip on phones, 80% from md.
// - Each booking chip shows two lines: "Guest · Unit" and the amount paid (or "Pending
//   payment"). Every booking is shown (no "+N more"); busy weeks grow taller.
// - Only the focused month and its neighbors mount a full calendar; farther months render a
//   same-width placeholder until they come near, to keep the strip light.
// - Phones only (md:hidden): the focused month's bookings are listed below the strip.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Calendar, dateFnsLocalizer, type Event, type EventProps } from "react-big-calendar";
import {
  format,
  parse,
  startOfWeek,
  getDay,
  addDays,
  startOfDay,
  addMonths,
  startOfMonth,
  endOfMonth,
} from "date-fns";
import { enUS } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { List, ListItem } from "@astryxdesign/core/List";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { cn } from "@/lib/utils";
import type { BookingWithUnit } from "@/types";

const locales = { "en-US": enUS };
const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales });

/** Same hues as StatusBadge kind="booking" (pending yellow, confirmed green, completed purple). */
const STATUS_HUE: Record<string, string> = {
  pending: "yellow",
  confirmed: "green",
  completed: "purple",
  cancelled: "red",
};

const LEGEND = ["pending", "confirmed", "completed"] as const;

/** Months shown on each side of the current month. */
const MONTHS_EACH_SIDE = 12;

type CalendarBooking = BookingWithUnit & { amount_paid?: number | null };

interface CalendarEvent extends Event {
  bookingId: string;
  status: string;
  label: string;
  payment: string;
}

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2 });

function paymentLabel(amountPaid: number | null | undefined) {
  return amountPaid && amountPaid > 0 ? `${peso.format(amountPaid)} paid` : "Pending payment";
}

/** Two-line chip: "Guest · Unit" and the payment line. Each line truncates on its own. */
function BookingChip({ event }: EventProps<CalendarEvent>) {
  return (
    <span className="flex min-w-0 flex-col leading-tight" title={`${event.label}\n${event.payment}`}>
      <span className="truncate">{event.label}</span>
      <span className="truncate text-[0.625rem] font-normal opacity-80">{event.payment}</span>
    </span>
  );
}

export default function BookingCalendar({ bookings }: { bookings: CalendarBooking[] }) {
  const router = useRouter();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const monthRefs = useRef<(HTMLElement | null)[]>([]);

  // Month strip: today's month in the middle, MONTHS_EACH_SIDE on each side.
  const months = useMemo(() => {
    const base = startOfMonth(new Date());
    return Array.from({ length: MONTHS_EACH_SIDE * 2 + 1 }, (_, i) => addMonths(base, i - MONTHS_EACH_SIDE));
  }, []);
  const todayIndex = MONTHS_EACH_SIDE;
  const [focused, setFocused] = useState(todayIndex);

  const events: CalendarEvent[] = useMemo(
    () =>
      bookings.map((b) => {
        const label = `${b.guest_name}${b.units ? ` · ${b.units.name}` : ""}`;
        return {
          bookingId: b.id,
          label,
          title: label,
          payment: paymentLabel(b.amount_paid),
          start: new Date(b.check_in),
          end: new Date(b.check_out),
          status: b.status,
        };
      }),
    [bookings],
  );

  // date → dominant status, for the day-cell tint
  const bookedDays = useMemo(() => {
    const map = new Map<string, string>();
    events.forEach((e) => {
      let current = startOfDay(e.start as Date);
      const end = startOfDay(e.end as Date);
      while (current <= end) {
        const key = format(current, "yyyy-MM-dd");
        if (!map.has(key) || e.status === "confirmed") map.set(key, e.status);
        current = addDays(current, 1);
      }
    });
    return map;
  }, [events]);

  const scrollToMonth = useCallback((index: number, behavior: ScrollBehavior = "smooth") => {
    const scroller = scrollerRef.current;
    const target = monthRefs.current[index];
    if (!scroller || !target) return;
    const left = target.offsetLeft - (scroller.clientWidth - target.clientWidth) / 2;
    scroller.scrollTo({ left, behavior });
  }, []);

  // Start centered on the current month, without animating.
  useLayoutEffect(() => {
    scrollToMonth(todayIndex, "instant");
  }, [scrollToMonth, todayIndex]);

  // Track which month card is centered while the user swipes or scrolls: on every scroll frame,
  // the card whose center is nearest the strip's center is the focused one. (An
  // IntersectionObserver used to pick the most visible card among the entries of each callback,
  // but a callback only lists the cards that just crossed a threshold. When the last one was a
  // neighbor sliding out, that neighbor stayed highlighted while the centered month was dimmed.)
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const strip = scroller.getBoundingClientRect();
      const center = strip.left + strip.width / 2;
      let nearest = -1;
      let nearestDistance = Infinity;
      monthRefs.current.forEach((el, index) => {
        if (!el) return;
        // Scaling keeps a card's center in place, so the dimmed neighbors measure true.
        const card = el.getBoundingClientRect();
        const distance = Math.abs(card.left + card.width / 2 - center);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = index;
        }
      });
      if (nearest >= 0) setFocused(nearest);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [months.length]);

  const go = (index: number) => scrollToMonth(Math.max(0, Math.min(months.length - 1, index)));

  const focusedMonth = months[focused];
  const monthStart = startOfMonth(focusedMonth);
  const monthEnd = endOfMonth(focusedMonth);
  const monthBookings = bookings
    .filter((b) => new Date(b.check_in) <= monthEnd && new Date(b.check_out) >= monthStart)
    .sort((a, b) => a.check_in.localeCompare(b.check_in));

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-lg border border-border bg-card py-3 sm:py-4">
        {/* Toolbar */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-3 sm:px-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Status legend">
            {LEGEND.map((status) => (
              <StatusBadge key={status} kind="booking" value={status} />
            ))}
          </div>
          <div className="flex items-center gap-1">
            <IconButton
              size="sm"
              variant="secondary"
              label="Previous month"
              icon={<ChevronLeft className="h-4 w-4" />}
              onClick={() => go(focused - 1)}
              isDisabled={focused === 0}
            />
            <Button size="sm" variant="secondary" label="Today" onClick={() => go(todayIndex)} />
            <IconButton
              size="sm"
              variant="secondary"
              label="Next month"
              icon={<ChevronRight className="h-4 w-4" />}
              onClick={() => go(focused + 1)}
              isDisabled={focused === months.length - 1}
            />
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {format(focusedMonth, "MMMM yyyy")}
        </p>

        {/* Month strip */}
        <div
          ref={scrollerRef}
          tabIndex={0}
          aria-label="Months"
          className="booking-month-strip flex items-start gap-3 overflow-x-auto overscroll-x-contain snap-x snap-mandatory px-[6%] pb-2 focus-visible:outline-none md:gap-5 md:px-[10%]"
        >
          {months.map((month, index) => {
            const distance = Math.abs(index - focused);
            const isFocused = distance === 0;
            const shouldMount = distance <= 1;
            const rangeStart = addDays(startOfMonth(month), -7);
            const rangeEnd = addDays(endOfMonth(month), 7);
            const monthEvents = shouldMount
              ? events.filter((e) => (e.start as Date) <= rangeEnd && (e.end as Date) >= rangeStart)
              : [];
            return (
              <section
                key={month.toISOString()}
                ref={(el) => {
                  monthRefs.current[index] = el;
                }}
                data-index={index}
                aria-label={format(month, "MMMM yyyy")}
                aria-current={isFocused ? "date" : undefined}
                onClick={isFocused ? undefined : () => go(index)}
                className={cn(
                  "booking-calendar w-[88%] shrink-0 snap-center transition-[opacity,transform] duration-300 md:w-[80%]",
                  "motion-reduce:transition-none",
                  isFocused ? "opacity-100" : "cursor-pointer scale-[0.97] opacity-35 motion-reduce:scale-100",
                )}
              >
                <Heading level={2} className="mb-3">
                  {format(month, "MMMM yyyy")}
                </Heading>
                {shouldMount ? (
                  <div className={cn(!isFocused && "pointer-events-none")}>
                    <Calendar
                      localizer={localizer}
                      events={monthEvents}
                      startAccessor="start"
                      endAccessor="end"
                      views={["month"]}
                      defaultView="month"
                      toolbar={false}
                      showAllEvents
                      formats={{ dateFormat: "d" }}
                      date={month}
                      onNavigate={() => {}}
                      components={{ event: BookingChip }}
                      dayPropGetter={(date) => {
                        const status = bookedDays.get(format(date, "yyyy-MM-dd"));
                        const hue = status ? STATUS_HUE[status] : undefined;
                        if (!hue) return {};
                        return {
                          style: { backgroundColor: `color-mix(in srgb, var(--color-background-${hue}) 35%, transparent)` },
                        };
                      }}
                      eventPropGetter={(event) => {
                        const hue = STATUS_HUE[(event as CalendarEvent).status];
                        return {
                          style: {
                            backgroundColor: hue ? `var(--color-background-${hue})` : "var(--color-background-muted)",
                            color: hue ? `var(--color-text-${hue})` : "var(--color-text-primary)",
                            border: "none",
                            fontWeight: 500,
                            padding: "3px 6px",
                          },
                        };
                      }}
                      onSelectEvent={(event) => {
                        router.push(`/admin/bookings/${(event as CalendarEvent).bookingId}`);
                      }}
                    />
                  </div>
                ) : (
                  <Skeleton height={520} radius={3} />
                )}
              </section>
            );
          })}
        </div>
      </div>

      <section className="flex flex-col gap-2 md:hidden" aria-labelledby="calendar-month-list">
        <Heading level={2} id="calendar-month-list">
          {`Bookings in ${format(focusedMonth, "MMMM")}`}
        </Heading>
        {monthBookings.length === 0 ? (
          <Text color="secondary" display="block">
            No bookings this month.
          </Text>
        ) : (
          <List hasDividers edge="flush">
            {monthBookings.map((b) => {
              const stay = `${format(new Date(b.check_in), "MMM d")} to ${format(new Date(b.check_out), "MMM d")}`;
              return (
                <ListItem
                  key={b.id}
                  href={`/admin/bookings/${b.id}`}
                  label={b.guest_name}
                  description={
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {[b.units?.name, stay, paymentLabel(b.amount_paid)].filter(Boolean).join(" · ")}
                    </Text>
                  }
                  endContent={<StatusBadge kind="booking" value={b.status} />}
                />
              );
            })}
          </List>
        )}
      </section>
    </div>
  );
}
