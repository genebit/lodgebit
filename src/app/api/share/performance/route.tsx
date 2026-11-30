import { NextRequest, NextResponse } from "next/server";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  computePerformance,
  parsePeriod,
  type CalendarDay,
  type Performance,
  type PerformanceBooking,
} from "@/lib/performance";

/**
 * GET /api/share/performance?period=week|month|year|all&revenue=0|1
 * A shareable story image (PNG, 1080x1920, 9:16) of the period's performance, opened from the
 * dashboard's share button: the residence photo and name, the period, an occupancy trace, a
 * mini calendar of booked days, and the headline figures. Revenue only with revenue=1.
 */

const querySchema = z.object({
  period: z.string().optional(),
  revenue: z.enum(["0", "1"]).default("0"),
});

const WIDTH = 1080;
const HEIGHT = 1920;
const CONTENT = 920;
// Brand kit colours (globals.css --lb-*): the image is always the dark version.
const MIRAGE = "#172429";
const WILD_SAND = "#E6EEF0";
const DEEP_SEA_GREEN = "#0B4D52";
const BLAZE_ORANGE = "#FF5F00";
const BAND = "#BFE0E2";

type FontEntry = { name: string; data: Buffer; weight: 400 | 700 | 800; style: "normal" | "italic" };
let fontsPromise: Promise<FontEntry[]> | null = null;

/** Brand fonts, read once per server instance. Geist is last: it carries the ₱ sign. */
function loadFonts() {
  fontsPromise ??= (async () => {
    const dir = join(process.cwd(), "src/assets/fonts");
    const [regular, bold, extraBold, display, geist] = await Promise.all([
      readFile(join(dir, "Figtree-Regular.ttf")),
      readFile(join(dir, "Figtree-Bold.ttf")),
      readFile(join(dir, "Figtree-ExtraBold.ttf")),
      readFile(join(dir, "BricolageGrotesque-ExtraBold.ttf")),
      readFile(join(dir, "Geist-Regular.ttf")),
    ]);
    return [
      { name: "Figtree", data: regular, weight: 400, style: "normal" },
      { name: "Figtree", data: bold, weight: 700, style: "normal" },
      { name: "Figtree", data: extraBold, weight: 800, style: "normal" },
      { name: "Bricolage Grotesque", data: display, weight: 800, style: "normal" },
      { name: "Geist", data: geist, weight: 400, style: "normal" },
    ];
  })();
  return fontsPromise;
}

function peso(value: number): string {
  return `₱${Math.round(value).toLocaleString("en-PH")}`;
}

/**
 * SVG path for the occupancy trace, scaled into width x height and smoothed into a curve
 * (Catmull-Rom as cubic Beziers, control points clamped to the box) so it reads like a route.
 */
function tracePath(series: number[], width: number, height: number): string {
  const values = series.length > 1 ? series : [series[0] ?? 0, series[0] ?? 0];
  const max = Math.max(1, ...values);
  const pad = 8;
  const step = width / (values.length - 1);
  const pts = values.map((v, i) => ({ x: i * step, y: height - pad - (v / max) * (height - pad * 2) }));
  const clampY = (y: number) => Math.min(height - pad, Math.max(pad, y));
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: clampY(p1.y + (p2.y - p0.y) / 6) };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: clampY(p2.y - (p3.y - p1.y) / 6) };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function Trace({ series }: { series: number[] }) {
  const height = 120;
  return (
    <svg width={CONTENT} height={height} viewBox={`0 0 ${CONTENT} ${height}`}>
      <line x1="0" y1={height - 8} x2={CONTENT} y2={height - 8} stroke={WILD_SAND} strokeOpacity="0.18" strokeWidth="3" />
      <path d={tracePath(series, CONTENT, height)} fill="none" stroke={BLAZE_ORANGE} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Cell colour: Blaze Orange, more solid the more units were booked; a faint tile if none. */
function cellFill(fill: number): string {
  if (fill <= 0) return "rgba(228,238,240,0.08)";
  const alpha = 0.45 + 0.55 * fill;
  return `rgba(255,95,0,${alpha.toFixed(2)})`;
}

const WEEKDAYS_SUN = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAYS_MON = ["M", "T", "W", "T", "F", "S", "S"];

/** A row of day cells with day numbers (week and month layouts). */
function DayCell({ day, size, height }: { day: CalendarDay | null; size: number; height: number }) {
  if (!day) return <div style={{ display: "flex", width: size, height }} />;
  const booked = day.fill > 0;
  return (
    <div
      style={{
        display: "flex",
        width: size,
        height,
        borderRadius: 16,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: cellFill(day.fill),
        color: booked ? MIRAGE : WILD_SAND,
        opacity: booked ? 1 : 0.75,
        fontSize: 34,
        fontWeight: booked ? 700 : 400,
      }}
    >
      {day.day}
    </div>
  );
}

function MiniCalendar({ p }: { p: Performance }) {
  const cal = p.calendar;
  const gap = 10;
  const size = Math.floor((CONTENT - gap * 6) / 7);

  if (cal.kind === "week" || cal.kind === "month") {
    const cells: (CalendarDay | null)[] =
      cal.kind === "month" ? [...Array.from({ length: cal.leading }, () => null), ...cal.days] : cal.days;
    while (cells.length % 7) cells.push(null);
    const rows = Array.from({ length: cells.length / 7 }, (_, r) => cells.slice(r * 7, r * 7 + 7));
    const cellHeight = cal.kind === "week" ? 120 : 76;
    const headers = cal.kind === "week" ? WEEKDAYS_MON : WEEKDAYS_SUN;
    return (
      <div style={{ display: "flex", flexDirection: "column", gap }}>
        <div style={{ display: "flex", gap }}>
          {headers.map((h, i) => (
            <div key={i} style={{ display: "flex", width: size, justifyContent: "center", fontSize: 28, opacity: 0.6 }}>
              {h}
            </div>
          ))}
        </div>
        {rows.map((row, r) => (
          <div key={r} style={{ display: "flex", gap }}>
            {row.map((day, i) => (
              <DayCell key={i} day={day} size={size} height={cellHeight} />
            ))}
          </div>
        ))}
      </div>
    );
  }

  // Heatmap: Sunday-first week columns.
  const cells: (CalendarDay | null)[] = [...Array.from({ length: cal.leading }, () => null), ...cal.days];
  while (cells.length % 7) cells.push(null);
  const weeks = cells.length / 7;
  const hGap = 4;
  const cell = Math.floor((CONTENT - (weeks - 1) * hGap) / weeks);
  return (
    <div style={{ display: "flex", gap: hGap }}>
      {Array.from({ length: weeks }, (_, w) => (
        <div key={w} style={{ display: "flex", flexDirection: "column", gap: hGap }}>
          {cells.slice(w * 7, w * 7 + 7).map((day, d) => (
            <div
              key={d}
              style={{
                display: "flex",
                width: cell,
                height: cell,
                borderRadius: 3,
                backgroundColor: day ? cellFill(day.fill) : "transparent",
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

function calendarCaption(p: Performance): string {
  const scope =
    p.calendar.kind === "heatmap"
      ? p.calendar.isLastYear
        ? " in the last year"
        : ` in ${p.label}`
      : "";
  return `${p.bookedDays} of ${p.calendarDays} days booked${scope}`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", fontSize: 30, color: WILD_SAND, opacity: 0.7 }}>{label}</div>
      <div style={{ display: "flex", fontSize: 96, fontWeight: 700, color: WILD_SAND, letterSpacing: -2, lineHeight: 1 }}>
        {/* Figtree has no ₱: draw just the sign in Geist so the digits stay bold Figtree. */}
        {value.startsWith("₱") ? (
          <>
            <span style={{ fontFamily: "Geist", fontWeight: 400, marginRight: 6 }}>₱</span>
            <span>{value.slice(1)}</span>
          </>
        ) : (
          value
        )}
      </div>
    </div>
  );
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const period = parsePeriod(parsed.data.period);
  const withRevenue = parsed.data.revenue === "1";

  const [bookingsRes, unitsRes, residencesRes] = await Promise.all([
    supabaseAdmin.from("bookings").select("check_in, check_out, status, total_amount, pax").is("deleted_at", null),
    supabaseAdmin.from("units").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("residences").select("name, cover_image_url").order("name"),
  ]);
  const error = bookingsRes.error ?? unitsRes.error ?? residencesRes.error;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const p = computePerformance((bookingsRes.data ?? []) as PerformanceBooking[], unitsRes.count ?? 0, period);
  const residences = (residencesRes.data ?? []) as { name: string; cover_image_url: string | null }[];
  const title = residences.length === 1 ? residences[0].name : "Lodgebit";
  const cover = residences.find((r) => r.cover_image_url)?.cover_image_url ?? null;
  const fonts = await loadFonts();
  const photoHeight = 900;

  const image = (
    <div
      style={{
        width: WIDTH,
        height: HEIGHT,
        display: "flex",
        flexDirection: "column",
        position: "relative",
        backgroundColor: MIRAGE,
        fontFamily: "Figtree",
        color: WILD_SAND,
      }}
    >
      {/* Photo across the top, fading into Mirage. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: WIDTH,
          height: photoHeight,
          display: "flex",
          backgroundImage: `linear-gradient(180deg, ${DEEP_SEA_GREEN}, ${MIRAGE})`,
        }}
      >
        {cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} width={WIDTH} height={photoHeight} style={{ objectFit: "cover" }} alt="" />
        )}
      </div>
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: WIDTH,
          height: photoHeight,
          display: "flex",
          backgroundImage: `linear-gradient(180deg, rgba(23,36,41,0.2) 0%, rgba(23,36,41,0.55) 40%, ${MIRAGE} 88%)`,
        }}
      />

      {/* Logo: the brand mark (house in band, orange timer ring) beside the wordmark. */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, position: "absolute", top: 84, left: 80 }}>
        <svg width={55} height={48} viewBox="14 22 92 80" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M18 98 H102 M30 98 V56 L60 28 L90 56 V98 M53 98 V84 a7 7 0 0 1 14 0 V98"
            stroke={BAND}
            strokeWidth="7"
          />
          <circle cx="60" cy="56" r="7" stroke={BLAZE_ORANGE} strokeWidth="4" strokeDasharray="31.67 12.31" transform="rotate(-90 60 56)" />
        </svg>
        <div style={{ display: "flex", fontSize: 44, fontWeight: 800, letterSpacing: -0.9 }}>Lodgebit</div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          bottom: 110,
          display: "flex",
          flexDirection: "column",
          gap: 44,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", fontSize: 42, opacity: 0.75 }}>{p.label}</div>
          <div
            style={{
              display: "flex",
              fontFamily: "Bricolage Grotesque",
              fontWeight: 800,
              letterSpacing: -2,
              fontSize: 100,
              lineHeight: 1.1,
              paddingBottom: 8,
            }}
          >
            {title}
          </div>
        </div>

        <Trace series={p.series} />

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <MiniCalendar p={p} />
          <div style={{ display: "flex", fontSize: 32, opacity: 0.75 }}>{calendarCaption(p)}</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 36 }}>
          <div style={{ display: "flex", gap: 24 }}>
            <Stat label={p.bookings === 1 ? "Booking" : "Bookings"} value={String(p.bookings)} />
            <Stat label="Nights" value={String(p.nights)} />
            <Stat label={p.guests === 1 ? "Guest" : "Guests"} value={String(p.guests)} />
          </div>
          {withRevenue && (
            <div style={{ display: "flex" }}>
              <Stat label="Revenue" value={peso(p.revenue)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return new ImageResponse(image, {
    width: WIDTH,
    height: HEIGHT,
    fonts,
    headers: { "Cache-Control": "private, no-store" },
  });
}
