"use client";

// Responsive contract: a "booking created" summary shown once, right after Create Booking
// succeeds, before the booking's detail page. Always dark (a nested Astryx Theme), like the
// admin frame, so the photo and the Blaze Orange night strip read the same in both modes.
// - Phones (<sm): full screen. The unit's cover photo fills the top, fading into Mirage; the
//   summary sits below it and the two actions are pinned to the bottom, full width.
// - sm+: the same summary as a portrait card (max 420px wide, 9:16-ish) centred on a dimmed
//   backdrop, like a story frame.
// Content: a check and "Booking created", the guest name (display face), unit and residence,
// the night strip (one segment per night, up to 21; a solid bar beyond) between the check-in
// and check-out day and time, three big figures (nights, guests, total) and the status badge.
// Actions: View booking (primary, focused, also Escape) and New booking. Entrance motion is a
// fade and rise, with the night strip filling left to right; all of it is skipped under
// reduced motion. The photo and residence name load after opening (GET /api/units/[id]); until
// then, or if that fails, the top is a Deep Sea Green to Mirage gradient.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Theme } from "@astryxdesign/core/theme";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { ArrowRight, Check, Plus } from "lucide-react";
import { themes, defaultThemeSlug } from "@/astryx-themes";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { cn } from "@/lib/utils";

export interface CreatedBookingSummary {
  id: string;
  guestName: string;
  unitId: string;
  unitName: string | null;
  /** "yyyy-MM-dd'T'HH:mm" (or "yyyy-MM-dd"). */
  checkIn: string;
  checkOut: string;
  pax: number;
  totalAmount: number;
  status: string;
}

interface BookingCreatedOverlayProps {
  booking: CreatedBookingSummary;
  onViewBooking: () => void;
  onNewBooking: () => void;
}

/** Up to this many nights the strip draws one segment per night. */
const MAX_SEGMENTS = 21;

function toLocalDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.max(0, Math.round((toLocalDate(checkOut).getTime() - toLocalDate(checkIn).getTime()) / 86_400_000));
}

function formatDay(value: string): string {
  return toLocalDate(value).toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric" });
}

function formatTime(value: string): string | null {
  const t = value.length >= 16 ? value.slice(11, 16) : "";
  if (!/^\d{2}:\d{2}$/.test(t)) return null;
  const [h, m] = t.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
}

function formatPeso(value: number): string {
  return `₱${value.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface UnitDetails {
  residences: { name: string } | null;
  unit_images: { image_url: string; is_cover: boolean; sort_order: number | null }[];
}

function coverOf(unit: UnitDetails): string | null {
  const images = unit.unit_images ?? [];
  const cover = images.find((img) => img.is_cover) ?? [...images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))[0];
  return cover?.image_url ?? null;
}

export default function BookingCreatedOverlay({ booking, onViewBooking, onNewBooking }: BookingCreatedOverlayProps) {
  const viewRef = useRef<HTMLButtonElement>(null);
  const [unit, setUnit] = useState<{ photo: string | null; residence: string | null } | null>(null);
  const [photoLoaded, setPhotoLoaded] = useState(false);

  const nights = nightsBetween(booking.checkIn, booking.checkOut);
  const segments = nights <= MAX_SEGMENTS ? nights : 0;

  // The unit's photo and residence name, for the top of the summary. Decorative: on failure
  // the gradient stays and nothing else changes.
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/units/${booking.unitId}`, { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<UnitDetails>) : null))
      .then((data) => {
        if (data) setUnit({ photo: coverOf(data), residence: data.residences?.name ?? null });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [booking.unitId]);

  // Modal behaviour: focus View booking, Escape views the booking, the page behind can't scroll.
  useEffect(() => {
    viewRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onViewBooking();
    };
    document.addEventListener("keydown", onKey);
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = overflow;
    };
  }, [onViewBooking]);

  const checkInTime = formatTime(booking.checkIn);
  const checkOutTime = formatTime(booking.checkOut);
  const place = [booking.unitName, unit?.residence].filter(Boolean).join(" · ");

  // Portalled to <body> so it covers the whole app shell (the side nav included), not just the
  // content panel's stacking context. It carries its own dark Theme, so tokens still resolve.
  return createPortal(
    <Theme theme={themes[defaultThemeSlug]} mode="dark">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-created-title"
        className="fixed inset-0 z-[60] flex items-stretch justify-center bg-[var(--brand-mirage-900)]/95 animate-in fade-in duration-300 motion-reduce:animate-none sm:items-center sm:p-6"
      >
        <div className="relative flex w-full flex-col overflow-hidden bg-[var(--brand-mirage)] text-[var(--brand-wild-sand)] animate-in fade-in slide-in-from-bottom-6 duration-500 motion-reduce:animate-none sm:max-h-[min(860px,100%)] sm:max-w-[420px] sm:rounded-2xl sm:border sm:border-white/10 sm:shadow-2xl">
          {/* Photo (or gradient) fading into Mirage. */}
          <div className="relative h-[38%] min-h-48 shrink-0 bg-gradient-to-b from-[var(--brand-deep-sea-green)] to-[var(--brand-mirage)] sm:h-64">
            {unit?.photo && (
              <Image
                src={unit.photo}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 420px"
                className={cn(
                  "object-cover transition-opacity duration-700 motion-reduce:transition-none",
                  photoLoaded ? "opacity-100" : "opacity-0",
                )}
                onLoad={() => setPhotoLoaded(true)}
                unoptimized
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-[var(--brand-mirage)]/10 via-[var(--brand-mirage)]/30 to-[var(--brand-mirage)]" />
          </div>

          <div className="relative -mt-16 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-5 pb-4 sm:px-6">
            <div className="flex flex-col gap-2">
              <span className="inline-flex items-center gap-2">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--color-accent)] text-[var(--brand-mirage)]">
                  <Check className="h-4 w-4" strokeWidth={3} aria-hidden />
                </span>
                <Text weight="semibold">Booking created</Text>
              </span>
              <h2
                id="booking-created-title"
                className="font-display text-[2.25rem] leading-[1.1] text-[var(--brand-wild-sand)] [overflow-wrap:anywhere]"
              >
                {booking.guestName}
              </h2>
              {place && (
                <Text color="secondary" display="block">
                  {place}
                </Text>
              )}
            </div>

            {/* The stay as a strip of nights (the "route" of a booking). */}
            <div className="flex flex-col gap-3">
              <div className="flex h-2.5 gap-1" aria-hidden>
                {segments > 0 ? (
                  Array.from({ length: segments }, (_, i) => (
                    <span
                      key={i}
                      className="flex-1 rounded-full bg-[var(--brand-blaze-orange)] animate-in fade-in zoom-in-50 fill-mode-both duration-300 motion-reduce:animate-none"
                      style={{ animationDelay: `${300 + i * Math.min(60, 600 / segments)}ms` }}
                    />
                  ))
                ) : (
                  <span className="flex-1 origin-left rounded-full bg-[var(--brand-blaze-orange)] animate-in fade-in slide-in-from-left-4 fill-mode-both duration-700 motion-reduce:animate-none" style={{ animationDelay: "300ms" }} />
                )}
              </div>
              <div className="flex items-start justify-between gap-4">
                <StayEnd label="Check-in" day={formatDay(booking.checkIn)} time={checkInTime} />
                <StayEnd label="Check-out" day={formatDay(booking.checkOut)} time={checkOutTime} align="end" />
              </div>
            </div>

            <dl className="grid grid-cols-3 items-end gap-3 border-t border-white/10 pt-5">
              <Figure label={nights === 1 ? "Night" : "Nights"} value={String(nights)} />
              <Figure label={booking.pax === 1 ? "Guest" : "Guests"} value={String(booking.pax)} />
              <Figure label="Total" value={formatPeso(booking.totalAmount)} isSmall />
            </dl>

            <div>
              <StatusBadge kind="booking" value={booking.status} />
            </div>
          </div>

          <div className="flex shrink-0 flex-col gap-2 border-t border-white/10 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6">
            <Button
              ref={viewRef}
              variant="primary"
              size="lg"
              label="View booking"
              icon={<ArrowRight className="h-5 w-5" />}
              onClick={onViewBooking}
              className="w-full"
            />
            <Button
              variant="ghost"
              size="lg"
              label="New booking"
              icon={<Plus className="h-5 w-5" />}
              onClick={onNewBooking}
              className="w-full"
            />
          </div>
        </div>
      </div>
    </Theme>,
    document.body,
  );
}

function StayEnd({ label, day, time, align = "start" }: { label: string; day: string; time: string | null; align?: "start" | "end" }) {
  return (
    <div className={cn("flex min-w-0 flex-col", align === "end" && "items-end text-right")}>
      <Text size="sm" color="secondary">
        {label}
      </Text>
      <Text weight="semibold">{day}</Text>
      {time && (
        <Text size="sm" color="secondary">
          {time}
        </Text>
      )}
    </div>
  );
}

function Figure({ label, value, isSmall = false }: { label: string; value: string; isSmall?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt>
        <Text size="sm" color="secondary">
          {label}
        </Text>
      </dt>
      <dd
        className={cn(
          "font-semibold leading-none tracking-tight tabular-nums text-[var(--brand-wild-sand)] [overflow-wrap:anywhere]",
          isSmall ? "text-xl" : "text-[2rem]",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
