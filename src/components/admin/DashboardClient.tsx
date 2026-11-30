"use client";

/*
 * Responsive contract (dashboard)
 * - 390px (phones): single column. Toolbar = full-width period SegmentedControl (short labels).
 *   KPI cards stack, chart is shorter (180px), the booked-dates
 *   calendar card sits under the chart at full width, Recent Bookings render as List rows
 *   (guest, "Unit · dates", amount + status badge) that open the booking.
 * - md+ (768px): KPI Grid reflows to 2-3 columns, Recent Bookings render as a Table whose
 *   rows open the booking (guest name is the keyboard link).
 * - Revenue chart (always Jan to Dec of the current year) and the booked-dates calendar share
 *   one Card: stacked below lg, side by side with a divider from lg (calendar column 18rem).
 *   Neither follows the period filter; the calendar always shows every non-cancelled booking.
 * - Share and "Hide amounts" eye buttons at the end of the period toolbar (the segmented control shrinks
 *   to make room on phones). Hidden: amounts read "₱ •••••", the revenue delta and sparkline
 *   are dropped, the yearly chart shows equal dimmed placeholder bars without its amount axis
 *   or tooltip. The choice is a
 *   cookie the page reads on the server, so it survives reloads without a flash of amounts.
 * - Share button (next to the eye toggle) opens SharePerformanceDialog: a story image of the
 *   selected period to share or download.
 * Nothing scrolls horizontally at 390px.
 */

import { useState, useMemo, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfYear,
  endOfYear,
  isWithinInterval,
  parseISO,
  format,
  eachDayOfInterval,
  eachMonthOfInterval,
  startOfDay,
  subWeeks,
  subMonths,
  subYears,
  subDays,
} from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { Link } from "@astryxdesign/core/Link";
import { List, ListItem } from "@astryxdesign/core/List";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
// Astryx's Calendar has no per-day rendering hook, so the booked-dates mini calendar
// (highlights + per-unit dots) stays on the react-day-picker based component.
import { Calendar, CalendarDayButton } from "@/components/ui/calendar";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown, Users, BedDouble, CalendarDays, Wallet, Eye, EyeOff, Share2 } from "lucide-react";
import { IconButton } from "@astryxdesign/core/IconButton";
import { MASKED_AMOUNT, saveHideFinancials } from "@/lib/hide-financials";
import SharePerformanceDialog from "@/components/admin/SharePerformanceDialog";
import type { DashboardBooking } from "@/app/admin/dashboard/page";

type Period = "week" | "month" | "year" | "all";

interface Props {
  bookings: DashboardBooking[];
  residenceCount: number;
  unitCount: number;
  /** "Hide amounts" preference read from its cookie on the server. */
  defaultHideFinancials?: boolean;
}

const PERIOD_LABELS: Record<Period, string> = {
  week: "This Week",
  month: "This Month",
  year: "This Year",
  all: "All Time",
};

/** Short segment labels so the four options fit one row on a 390px phone. */
const PERIOD_SHORT_LABELS: Record<Period, string> = {
  week: "Week",
  month: "Month",
  year: "Year",
  all: "All time",
};

const PERIODS = Object.keys(PERIOD_LABELS) as Period[];

function getPeriodInterval(period: Period): { start: Date; end: Date } | null {
  const now = new Date();
  if (period === "week")
    return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
  if (period === "month") return { start: startOfMonth(now), end: endOfMonth(now) };
  if (period === "year") return { start: startOfYear(now), end: endOfYear(now) };
  return null;
}

function filterByPeriod(bookings: DashboardBooking[], period: Period): DashboardBooking[] {
  const interval = getPeriodInterval(period);
  if (!interval) return bookings;
  return bookings.filter((b) => isWithinInterval(parseISO(b.check_in), interval));
}

/**
 * The nights of a stay: check-in up to the day before check-out (the guest leaves on the
 * check-out morning, so that night is free). Same rule as the booking form and the share image.
 */
function stayNights(b: DashboardBooking): Date[] {
  const start = parseISO(b.check_in);
  const lastNight = subDays(parseISO(b.check_out), 1);
  return lastNight < start ? [] : eachDayOfInterval({ start, end: lastNight });
}

function formatCurrency(val: number) {
  return `₱${val.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Axis ticks: ₱0, ₱500, ₱1.5k, ₱12k (distinct labels for half-thousand steps). */
function formatAxisCurrency(val: number) {
  if (Math.abs(val) < 1000) return `₱${val}`;
  const k = val / 1000;
  return `₱${Number.isInteger(k) ? k : k.toFixed(1)}k`;
}

function formatStayRange(b: DashboardBooking) {
  return `${format(parseISO(b.check_in), "MMM d")} - ${format(parseISO(b.check_out), "MMM d, yyyy")}`;
}

/**
 * Mid-tone of an Astryx hue, theme-aware in light and dark. The lodgebit theme's icon
 * tokens are near-black in light mode and its border tokens near-pastel, so a dot mixes
 * the two to stay distinguishable from its neighbours in both modes.
 */
function hue(name: string) {
  return `color-mix(in oklab, var(--color-icon-${name}), var(--color-border-${name}))`;
}

/** Fixed-order data-viz hues for per-unit dots (assigned by sorted unit name). */
const UNIT_DOT_COLORS = ["blue", "orange", "purple", "teal", "pink", "yellow", "cyan", "red"].map(hue);
const FALLBACK_DOT_COLOR = hue("gray");

/** Same hues as StatusBadge kind="booking" (yellow/green/purple/red). */
const BREAKDOWN_ROWS = [
  { key: "pending", label: "Pending", color: hue("yellow") },
  { key: "confirmed", label: "Confirmed", color: hue("green") },
  { key: "completed", label: "Completed", color: hue("purple") },
  { key: "cancelled", label: "Cancelled", color: hue("red") },
] as const;

/** Round y-axis ticks (0 plus four steps of 1/2/2.5/5 x 10^n) covering the tallest bar. */
function niceTicks(max: number): number[] {
  if (max <= 0) return [0];
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  return [0, step, step * 2, step * 3, step * 4];
}

function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, backgroundColor: color }}
    />
  );
}

export default function DashboardClient({
  bookings,
  residenceCount,
  unitCount,
  defaultHideFinancials = false,
}: Props) {
  const [hideFinancials, setHideFinancials] = useState(defaultHideFinancials);
  const [isShareOpen, setIsShareOpen] = useState(false);
  /** Money as shown: formatted, or masked while amounts are hidden. */
  const money = (val: number) => (hideFinancials ? MASKED_AMOUNT : formatCurrency(val));

  function toggleHideFinancials() {
    const next = !hideFinancials;
    setHideFinancials(next);
    saveHideFinancials(next);
  }

  const router = useRouter();
  const [period, setPeriod] = useState<Period>("month");

  const filtered = useMemo(() => filterByPeriod(bookings, period), [bookings, period]);

  const kpis = useMemo(() => {
    const nonCancelled = filtered.filter((b) => b.status !== "cancelled");
    const grossRevenue = nonCancelled.reduce((sum, b) => sum + (b.total_amount ?? 0), 0);
    return {
      total: filtered.length,
      confirmed: filtered.filter((b) => b.status === "confirmed").length,
      completed: filtered.filter((b) => b.status === "completed").length,
      cancelled: filtered.filter((b) => b.status === "cancelled").length,
      pending: filtered.filter((b) => b.status === "pending").length,
      grossRevenue,
    };
  }, [filtered]);

  // Revenue in the previous period of the same length (last week / month / year), for the delta.
  const previousRevenue = useMemo(() => {
    if (period === "all") return null;
    const now = new Date();
    const interval =
      period === "week"
        ? { start: startOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }), end: endOfWeek(subWeeks(now, 1), { weekStartsOn: 1 }) }
        : period === "month"
          ? { start: startOfMonth(subMonths(now, 1)), end: endOfMonth(subMonths(now, 1)) }
          : { start: startOfYear(subYears(now, 1)), end: endOfYear(subYears(now, 1)) };
    return bookings
      .filter((b) => b.status !== "cancelled" && isWithinInterval(parseISO(b.check_in), interval))
      .reduce((sum, b) => sum + (b.total_amount ?? 0), 0);
  }, [bookings, period]);

  // Sparkline for the revenue tile, up to today so the line ends at "now": the running total
  // per day for week/month (daily check-in revenue alone is spiky), revenue per month for
  // year/all time.
  const sparkData = useMemo(() => {
    const nonCancelled = filtered.filter((b) => b.status !== "cancelled" && b.total_amount != null);
    const today = new Date();
    const sumBy = (key: string, pattern: string) =>
      nonCancelled
        .filter((b) => format(parseISO(b.check_in), pattern) === key)
        .reduce((sum, b) => sum + (b.total_amount ?? 0), 0);
    if (period === "week" || period === "month") {
      const start = period === "week" ? startOfWeek(today, { weekStartsOn: 1 }) : startOfMonth(today);
      let running = 0;
      return eachDayOfInterval({ start, end: today }).map((d) => {
        running += sumBy(format(d, "yyyy-MM-dd"), "yyyy-MM-dd");
        return { v: running };
      });
    }
    if (period === "year") {
      return eachMonthOfInterval({ start: startOfYear(today), end: today }).map((m) => ({ v: sumBy(format(m, "yyyy-MM"), "yyyy-MM") }));
    }
    const sorted = [...nonCancelled].sort((a, b) => a.check_in.localeCompare(b.check_in));
    if (sorted.length === 0) return [];
    return eachMonthOfInterval({ start: parseISO(sorted[0].check_in), end: today }).map((m) => ({
      v: sumBy(format(m, "yyyy-MM"), "yyyy-MM"),
    }));
  }, [filtered, period]);

  // Units with a stay in progress today (checked in, not yet past check-out day).
  const occupancy = useMemo(() => {
    const today = startOfDay(new Date());
    const occupied = new Set(
      bookings
        .filter((b) => b.status !== "cancelled" && b.unit_name && parseISO(b.check_in) <= today && parseISO(b.check_out) > today)
        .map((b) => b.unit_name as string),
    );
    return { occupied: occupied.size, rate: unitCount > 0 ? occupied.size / unitCount : 0 };
  }, [bookings, unitCount]);

  // Gross revenue is always shown by month for the current year (Jan to Dec), independent of
  // the period filter, so the trend across months stays visible. Cancelled bookings excluded,
  // revenue attributed to the check-in month (same rule as the KPI).
  const chartYear = new Date().getFullYear();
  const chartData = useMemo(() => {
    const nonCancelled = bookings.filter((b) => b.status !== "cancelled" && b.total_amount != null);
    const months = eachMonthOfInterval({
      start: startOfYear(new Date(chartYear, 0, 1)),
      end: endOfYear(new Date(chartYear, 0, 1)),
    });
    return months.map((month) => {
      const key = format(month, "yyyy-MM");
      const revenue = nonCancelled
        .filter((b) => format(parseISO(b.check_in), "yyyy-MM") === key)
        .reduce((sum, b) => sum + (b.total_amount ?? 0), 0);
      return { label: format(month, "MMM"), revenue };
    });
  }, [bookings, chartYear]);

  const recentBookings = useMemo(() => bookings.slice(0, 10), [bookings]);

  // The booked-dates calendar ignores the period filter: it always shows every non-cancelled
  // booking, so the month being browsed is never empty because of the selected tab.
  const bookedDates = useMemo(
    () =>
      bookings
        .filter((b) => b.status !== "cancelled")
        .flatMap((b) => {
          try {
            return stayNights(b);
          } catch {
            return [];
          }
        }),
    [bookings],
  );

  const unitColorMap = useMemo(() => {
    const units = [...new Set(bookings.map((b) => b.unit_name).filter(Boolean) as string[])].sort();
    return new Map(units.map((u, i) => [u, UNIT_DOT_COLORS[i % UNIT_DOT_COLORS.length]]));
  }, [bookings]);

  const dateDotMap = useMemo(() => {
    const map = new Map<string, string[]>();
    bookings
      .filter((b) => b.status !== "cancelled" && b.unit_name)
      .forEach((b) => {
        try {
          const days = stayNights(b);
          const color = unitColorMap.get(b.unit_name!) ?? FALLBACK_DOT_COLOR;
          days.forEach((day) => {
            const key = format(day, "yyyy-MM-dd");
            if (!map.has(key)) map.set(key, []);
            const existing = map.get(key)!;
            if (!existing.includes(color)) existing.push(color);
          });
        } catch {}
      });
    return map;
  }, [bookings, unitColorMap]);

  const legendUnits = useMemo(() => {
    const names = [...new Set(bookings.filter((b) => b.unit_name).map((b) => b.unit_name as string))].sort();
    return names.map((name) => ({ name, color: unitColorMap.get(name) ?? FALLBACK_DOT_COLOR }));
  }, [bookings, unitColorMap]);

  const customDayButton = useMemo(() => {
    function DayButtonWithDots({
      day,
      modifiers,
      className,
      children,
      ...props
    }: ComponentProps<typeof CalendarDayButton>) {
      const key = format(day.date, "yyyy-MM-dd");
      const dots = dateDotMap.get(key) ?? [];
      return (
        <CalendarDayButton
          day={day}
          modifiers={modifiers}
          className={cn(
            className,
            "rounded-md hover:bg-[var(--color-overlay-hover)]",
            modifiers.booked && "font-semibold text-[var(--color-text-accent)]",
            // Today: solid Blaze Orange with Mirage text (about 5.4:1; white on orange is ~3:1).
            modifiers.today &&
              "bg-[var(--brand-blaze-orange)] font-semibold text-[var(--brand-mirage)] hover:bg-[var(--brand-blaze-orange)] hover:brightness-95",
            dots.length > 0 && "relative overflow-visible",
          )}
          {...props}
        >
          {children}
          {dots.length > 0 && (
            <span
              className={cn(
                "pointer-events-none absolute inset-x-0 bottom-0.5 flex justify-center gap-0.5",
                // On today's orange fill, outline the unit dots so an orange dot stays visible.
                modifiers.today && "*:ring-1 *:ring-[var(--brand-mirage)]",
              )}
            >
              {dots.map((color, i) => (
                <Dot key={i} color={color} size={5} />
              ))}
            </span>
          )}
        </CalendarDayButton>
      );
    }
    return DayButtonWithDots;
  }, [dateDotMap]);

  const hasRevenue = chartData.length > 0 && !chartData.every((d) => d.revenue === 0);
  const yTicks = niceTicks(Math.max(0, ...chartData.map((d) => d.revenue)));
  // While amounts are hidden the chart gets equal placeholder bars: blurred real bars would
  // still show which months earned more.
  const chartDisplayData = hideFinancials ? chartData.map((d) => ({ ...d, revenue: 1 })) : chartData;

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar: period filter, then the "hide amounts" eye toggle at the end of the row. */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1 sm:max-w-sm sm:flex-none sm:basis-96">
          <SegmentedControl
            label="Period"
            size="sm"
            layout="fill"
            value={period}
            onChange={(v) => setPeriod(v as Period)}
          >
            {PERIODS.map((p) => (
              <SegmentedControlItem key={p} value={p} label={PERIOD_SHORT_LABELS[p]} />
            ))}
          </SegmentedControl>
        </div>
        <IconButton
          variant="secondary"
          label="Share performance"
          tooltip="Share performance"
          icon={<Share2 className="h-4 w-4" />}
          onClick={() => setIsShareOpen(true)}
          className="shrink-0 sm:ml-auto"
        />
        <IconButton
          variant="secondary"
          label={hideFinancials ? "Show amounts" : "Hide amounts"}
          tooltip={hideFinancials ? "Show amounts" : "Hide amounts"}
          icon={hideFinancials ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          onClick={toggleHideFinancials}
          aria-pressed={hideFinancials}
          className="shrink-0"
        />
      </div>

      {/* KPI tiles. Phones: one column. md: revenue spans the row, bookings + occupancy share
          the next. lg: one row, revenue (the lead figure) a little wider. Kept compact. */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr]">
        {/* Lead tile: gross revenue on the brand's Deep Sea Green, sparkline bottom-right. */}
        <section
          aria-label="Gross revenue"
          className="flex flex-col gap-3 rounded-lg p-4 md:col-span-2 lg:col-span-1"
          style={{ backgroundColor: "var(--brand-deep-sea-green)", color: "var(--brand-wild-sand)" }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-md bg-white/10" aria-hidden>
                <Wallet className="h-3.5 w-3.5" />
              </span>
              <span className="text-sm font-medium opacity-80">Gross revenue</span>
            </div>
            <span className="truncate text-xs opacity-70">{PERIOD_LABELS[period]}, excl. cancelled</span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
            <div className="min-w-0 space-y-2">
              <p className="text-inherit text-3xl font-semibold leading-none tracking-tight tabular-nums sm:text-[2.25rem]">
                {/* Keyed by the toggle, so hiding or showing amounts cross-fades instead of snapping. */}
                <span key={hideFinancials ? "hidden" : "shown"} className="ui-fade" aria-label={hideFinancials ? "Amount hidden" : undefined}>
                  {hideFinancials ? MASKED_AMOUNT : formatCurrency(kpis.grossRevenue)}
                </span>
              </p>
              <div className="flex min-h-6 items-center text-xs sm:text-sm">
                {!hideFinancials && (
                  <RevenueDelta current={kpis.grossRevenue} previous={previousRevenue} period={period} />
                )}
              </div>
            </div>
            {hideFinancials ? (
              <div className="h-12 w-28 shrink-0 sm:h-14 sm:w-36" aria-hidden />
            ) : (
              <RevenueSparkline data={sparkData} label={`Revenue trend, ${PERIOD_LABELS[period].toLowerCase()}`} />
            )}
          </div>
        </section>

        {/* Bookings: total + share by status. */}
        <Card padding={4}>
          <div className="@container flex h-full flex-col gap-3">
            <KpiHeader label="Bookings" icon={<Users className="h-3.5 w-3.5" />} />
            <div className="flex items-end justify-between gap-3">
              <div className="flex items-baseline gap-2 whitespace-nowrap">
                <Text size="2xl" weight="semibold" hasTabularNumbers>
                  {kpis.total}
                </Text>
                {/* The period label shows only when the tile is wide enough (phones); the period
                    filter above already names it. */}
                <span className="hidden @[21rem]:inline">
                  <Text size="sm" color="secondary">
                    {PERIOD_LABELS[period].toLowerCase()}
                  </Text>
                </span>
              </div>
              <div className="grid shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-0.5">
                {BREAKDOWN_ROWS.map(({ key, label, color }) => (
                  <span key={key} className="flex items-center gap-1">
                    <Dot color={color} size={7} />
                    <Text size="xsm" color="secondary">
                      {label}
                    </Text>
                    <Text size="xsm" weight="semibold" hasTabularNumbers>
                      {kpis[key]}
                    </Text>
                  </span>
                ))}
              </div>
            </div>
            <div
              className="mt-auto flex h-1.5 w-full overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={BREAKDOWN_ROWS.map(({ key, label }) => `${label} ${kpis[key]}`).join(", ")}
            >
              {kpis.total > 0 &&
                BREAKDOWN_ROWS.map(({ key, color }) =>
                  kpis[key] > 0 ? (
                    <span key={key} style={{ width: `${(kpis[key] / kpis.total) * 100}%`, backgroundColor: color }} />
                  ) : null,
                )}
            </div>
          </div>
        </Card>

        {/* Occupancy today (independent of the period filter). */}
        <Card padding={4}>
          <div className="flex h-full flex-col gap-3">
            <KpiHeader label="Occupancy today" icon={<BedDouble className="h-3.5 w-3.5" />} />
            <div className="flex items-baseline gap-2">
              <Text size="2xl" weight="semibold" hasTabularNumbers>
                {`${Math.round(occupancy.rate * 100)}%`}
              </Text>
              <Text size="sm" color="secondary" hasTabularNumbers>
                {`${occupancy.occupied} of ${unitCount} ${unitCount === 1 ? "unit" : "units"} occupied`}
              </Text>
            </div>
            <div className="mt-auto space-y-2">
              <div
                className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${Math.round(occupancy.rate * 100)} percent occupied`}
              >
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${Math.min(100, occupancy.rate * 100)}%` }}
                />
              </div>
              <Text size="xsm" color="secondary" display="block" hasTabularNumbers>
                {`Across ${residenceCount} ${residenceCount === 1 ? "residence" : "residences"} and ${unitCount} ${unitCount === 1 ? "unit" : "units"}`}
              </Text>
            </div>
          </div>
        </Card>
      </div>

      {/* Revenue by month + booked-dates calendar: one card. lg+: side by side with a divider;
          below lg: stacked, calendar under the chart. */}
      <Card>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-0">
          <div className="flex min-w-0 flex-col gap-4 lg:pr-6">
            <div className="flex items-center justify-between gap-2">
              <Heading level={2} weight="semibold" className="text-base">
                Gross Revenue: This Year
              </Heading>
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {chartYear}
              </Text>
            </div>
              {!hasRevenue ? (
                <EmptyState
                  isCompact
                  headingLevel={3}
                  icon={<TrendingUp className="h-6 w-6" />}
                  title={`No revenue in ${chartYear} yet`}
                  description="Revenue appears here by month as bookings check in."
                />
              ) : (
                <div className="relative h-[220px] sm:h-[260px] lg:h-[300px]">
                  {/* Hidden amounts: equal placeholder bars (dimmed and blurred) replace the real
                      ones, the amount axis and tooltip are dropped, and a label explains why. */}
                  {hideFinancials && (
                    <div className="ui-fade absolute inset-0 z-10 grid place-items-center">
                      <span className="inline-flex items-center gap-2 rounded-full border border-border bg-[var(--color-background-popover)] px-3 py-1.5">
                        <EyeOff className="h-4 w-4 text-muted-foreground" aria-hidden />
                        <Text size="sm" color="secondary">
                          Amounts hidden
                        </Text>
                      </span>
                    </div>
                  )}
                  <div
                    className={cn("h-full", hideFinancials && "pointer-events-none select-none opacity-40 blur-sm")}
                    aria-hidden={hideFinancials || undefined}
                  >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartDisplayData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--color-border)" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "var(--color-text-secondary)" }}
                        tickLine={false}
                        axisLine={{ stroke: "var(--color-border)" }}
                        minTickGap={4}
                      />
                      <YAxis
                        hide={hideFinancials}
                        tickFormatter={formatAxisCurrency}
                        ticks={yTicks}
                        domain={hideFinancials ? [0, 1.6] : [0, yTicks[yTicks.length - 1]]}
                        tick={{ fontSize: 11, fill: "var(--color-text-secondary)" }}
                        tickLine={false}
                        axisLine={false}
                        width={48}
                      />
                      {!hideFinancials && (
                      <Tooltip
                        cursor={{ fill: "var(--color-overlay-hover)" }}
                        formatter={(value) => [formatCurrency(Number(value)), "Revenue"]}
                        contentStyle={{
                          fontSize: 12,
                          backgroundColor: "var(--color-background-popover)",
                          border: "1px solid var(--color-border)",
                          color: "var(--color-text-primary)",
                          borderRadius: "var(--radius-element)",
                        }}
                        labelStyle={{ color: "var(--color-text-secondary)" }}
                        itemStyle={{ color: "var(--color-text-primary)" }}
                      />
                      )}
                      <Bar dataKey="revenue" fill="var(--brand-blaze-orange)" radius={[4, 4, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                  </div>
                </div>
              )}
          </div>
          <div className="flex flex-col gap-3 border-t pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <KpiLabel label="Booked Dates" icon={<CalendarDays className="h-4 w-4" />} />
              <div className="mx-auto w-full max-w-xs">
                <Calendar
                  mode="single"
                  className="bg-transparent p-0 text-[var(--color-text-primary)]"
                  classNames={{
                    today: "rounded-md",
                    outside: "text-[var(--color-text-disabled)] aria-selected:text-[var(--color-text-disabled)]",
                    weekday: "flex-1 select-none text-[0.75rem] font-normal text-[var(--color-text-secondary)]",
                    week: "mt-1 flex w-full",
                  }}
                  modifiers={{ booked: bookedDates }}
                  modifiersClassNames={{
                    booked: "rounded-md bg-[var(--color-accent-muted)]",
                  }}
                  components={{ DayButton: customDayButton }}
                />
              </div>
              {legendUnits.length > 0 && (
                <div className="flex flex-wrap gap-x-3 gap-y-1.5 border-t pt-2">
                  {legendUnits.map(({ name, color }) => (
                    <span key={name} className="flex min-w-0 max-w-[10rem] items-center gap-1.5">
                      <Dot color={color} />
                      <Text size="sm" color="secondary" maxLines={1}>
                        {name}
                      </Text>
                    </span>
                  ))}
                </div>
              )}
          </div>
        </div>
      </Card>

      <SharePerformanceDialog
        isOpen={isShareOpen}
        onOpenChange={setIsShareOpen}
        period={period}
        periodLabel={PERIOD_LABELS[period]}
      />

      {/* Recent bookings */}
      <Card padding={0}>
        <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
          <Heading level={2} weight="semibold" className="text-base">
            Recent Bookings
          </Heading>
          <Link href="/admin/bookings" size="sm">
            View all
          </Link>
        </div>

        {recentBookings.length === 0 ? (
          <div className="px-4 pb-6">
            <EmptyState
              isCompact
              headingLevel={3}
              title="No bookings yet"
              description="New bookings will show up here."
              actions={<Button size="sm" variant="primary" label="New Booking" href="/admin/bookings/new" />}
            />
          </div>
        ) : (
          <>
            {/* Phones: rows */}
            <div className="pb-2 md:hidden">
              <List hasDividers density="compact">
                {recentBookings.map((b) => (
                  <ListItem
                    key={b.id}
                    href={`/admin/bookings/${b.id}`}
                    label={b.guest_name}
                    description={`${b.unit_name ?? "No unit"} · ${formatStayRange(b)}`}
                    endContent={
                      <span className="flex flex-col items-end gap-1">
                        {b.total_amount != null && (
                          <Text size="sm" weight="medium" hasTabularNumbers>
                            {money(b.total_amount)}
                          </Text>
                        )}
                        <StatusBadge kind="booking" value={b.status} />
                      </span>
                    }
                  />
                ))}
              </List>
            </div>

            {/* md+: table */}
            <div className="hidden px-2 pb-2 md:block">
              <Table hasHover>
                <TableHeader>
                  <TableRow isHeaderRow>
                    <TableHeaderCell>Guest</TableHeaderCell>
                    <TableHeaderCell>Unit</TableHeaderCell>
                    <TableHeaderCell>Dates</TableHeaderCell>
                    <TableHeaderCell className="text-right">Amount</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentBookings.map((b) => (
                    <TableRow
                      key={b.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/admin/bookings/${b.id}`)}
                    >
                      <TableCell>
                        <Link href={`/admin/bookings/${b.id}`} color="primary" weight="medium">
                          {b.guest_name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Text color="secondary">{b.unit_name ?? "No unit"}</Text>
                      </TableCell>
                      <TableCell>
                        <Text color="secondary" hasTabularNumbers>
                          {formatStayRange(b)}
                        </Text>
                      </TableCell>
                      <TableCell className="text-right">
                        <Text weight="medium" hasTabularNumbers>
                          {b.total_amount != null ? money(b.total_amount) : ""}
                        </Text>
                      </TableCell>
                      <TableCell>
                        <StatusBadge kind="booking" value={b.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

const PREVIOUS_PERIOD: Record<Exclude<Period, "all">, string> = {
  week: "last week",
  month: "last month",
  year: "last year",
};

/** "▲ 12% vs last month" on the lead revenue tile; hidden for All time. */
function RevenueDelta({ current, previous, period }: { current: number; previous: number | null; period: Period }) {
  if (previous === null || period === "all") return null;
  const against = PREVIOUS_PERIOD[period];
  if (previous === 0) {
    return <span className="font-medium">{current > 0 ? `New revenue vs ${against}` : `No revenue ${against} either`}</span>;
  }
  const change = ((current - previous) / previous) * 100;
  const up = change >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 font-medium tabular-nums whitespace-nowrap">
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {`${up ? "+" : ""}${Math.round(change)}% vs ${against}`}
    </span>
  );
}

/** Small area sparkline for the revenue tile (no axes; the trend only). */
function RevenueSparkline({ data, label }: { data: { v: number }[]; label: string }) {
  if (data.length < 2 || data.every((d) => d.v === 0)) return null;
  return (
    <div className="h-12 w-28 shrink-0 sm:h-14 sm:w-36" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
          <defs>
            <linearGradient id="revenue-spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand-wild-sand)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--brand-wild-sand)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="v"
            stroke="var(--brand-wild-sand)"
            strokeWidth={1.75}
            fill="url(#revenue-spark-fill)"
            isAnimationActive={false}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** KPI tile header: a small tinted icon chip, then the label. */
function KpiHeader({ label, icon }: { label: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className="grid h-6 w-6 place-items-center rounded-md bg-muted text-[var(--color-icon-secondary)]">
        {icon}
      </span>
      <Text size="sm" weight="medium" color="secondary">
        {label}
      </Text>
    </div>
  );
}

function KpiLabel({ label, icon }: { label: string; icon: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Text size="sm" weight="medium" color="secondary">
        {label}
      </Text>
      <span aria-hidden className="text-[var(--color-icon-secondary)]">
        {icon}
      </span>
    </div>
  );
}
