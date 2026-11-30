"use client";

// Responsive contract (guest residence page, "Stays"):
// - Below md: one card per unit in a horizontal snap row; each card is 84% wide so the next
//   one peeks in. One unit: the card takes the full width.
// - md and up: a 2-column grid (3 from lg when there are 3+ units). A single unit becomes one
//   wide card, photos left and details right.
// - Each card shows up to three photos (one large, two small), the unit facts and its nightly
//   price. Any photo or "View photos" opens the full-screen viewer for that unit: swipe or
//   arrow keys to move, thumbnails along the bottom, Escape or the close button to leave.

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { BedDouble, ChevronLeft, ChevronRight, Images, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatPeso } from "@/components/public/format";

export interface PublicUnitImage {
  id: string;
  image_url: string;
  caption: string | null;
}

export interface PublicUnit {
  id: string;
  name: string;
  unit_type: string | null;
  capacity: number | null;
  price_per_night: number | null;
  description: string | null;
  floor_location: string | null;
  unit_images: PublicUnitImage[];
}

export default function UnitGallery({ units }: { units: PublicUnit[] }) {
  const [viewer, setViewer] = useState<{ unit: PublicUnit; index: number } | null>(null);
  const opener = useRef<HTMLElement | null>(null);

  const open = (unit: PublicUnit, index: number, trigger: HTMLElement) => {
    opener.current = trigger;
    setViewer({ unit, index });
  };
  const close = useCallback(() => {
    setViewer(null);
    opener.current?.focus({ preventScroll: true });
  }, []);

  if (units.length === 0) {
    return (
      <div className="ui-enter rounded-[28px] border border-dashed border-[color:var(--pub-line-strong)] px-6 py-16 text-center">
        <BedDouble className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
        <p className="mt-4 font-semibold">No units are open for booking right now.</p>
        <p className="mt-1 text-sm text-muted-foreground">Message the host to ask about upcoming openings.</p>
      </div>
    );
  }

  const single = units.length === 1;

  return (
    <>
      <ul
        className={cn(
          single
            ? "grid"
            : "-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 sm:scroll-px-8 [scrollbar-width:none] sm:-mx-8 sm:px-8 md:mx-0 md:grid md:overflow-visible md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden",
          !single && "md:grid-cols-2 md:gap-6",
          units.length >= 3 && "lg:grid-cols-3",
        )}
      >
        {units.map((unit, i) => (
          <li
            key={unit.id}
            data-reveal
            style={{ "--reveal-delay": `${i * 90}ms` } as React.CSSProperties}
            className={cn(!single && "w-[84%] shrink-0 snap-start sm:w-[60%] md:w-auto")}
          >
            <UnitCard unit={unit} wide={single} onOpen={open} />
          </li>
        ))}
      </ul>

      {viewer && <PhotoViewer unit={viewer.unit} startIndex={viewer.index} onClose={close} />}
    </>
  );
}

function UnitCard({
  unit,
  wide,
  onOpen,
}: {
  unit: PublicUnit;
  wide: boolean;
  onOpen: (unit: PublicUnit, index: number, trigger: HTMLElement) => void;
}) {
  const photos = unit.unit_images;
  // Three photos make a collage (one large, two small); fewer show just the first.
  const shown = photos.slice(0, photos.length >= 3 ? 3 : 1);
  const facts = [
    unit.unit_type && unit.unit_type !== "other" ? capitalize(unit.unit_type) : null,
    unit.capacity ? `Sleeps ${unit.capacity}` : null,
    unit.floor_location,
  ].filter(Boolean) as string[];

  return (
    <article
      className={cn(
        "group/card flex h-full flex-col gap-5 rounded-[28px] bg-card p-3 shadow-[0_1px_0_var(--color-border),0_18px_40px_-28px_rgb(var(--pub-shadow)/0.45)]",
        wide && "md:grid md:grid-cols-[1.45fr_1fr] md:items-center md:gap-10 md:p-4",
      )}
    >
      {/* Photos */}
      {shown.length === 0 ? (
        <div className="grid aspect-[4/3] place-items-center rounded-[20px] bg-[var(--lb-mist)] text-muted-foreground">
          <span className="flex flex-col items-center gap-2 text-sm">
            <Images className="h-6 w-6" aria-hidden="true" />
            Photos coming soon
          </span>
        </div>
      ) : (
        <div
          className={cn(
            "grid aspect-[4/3] gap-1.5 overflow-hidden rounded-[20px]",
            shown.length >= 3 && "grid-cols-[2fr_1fr] grid-rows-2",
            wide && shown.length >= 3 && "md:aspect-[16/11]",
          )}
        >
          {shown.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={(e) => onOpen(unit, idx, e.currentTarget)}
              className={cn(
                "relative overflow-hidden rounded-[6px] bg-[var(--lb-mist)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[color:var(--pub-on-photo)]",
                shown.length >= 3 && idx === 0 && "row-span-2",
              )}
              aria-label={`Open photo ${idx + 1} of ${photos.length} of ${unit.name}`}
            >
              <Image
                src={img.image_url}
                alt={img.caption ?? `${unit.name}, photo ${idx + 1}`}
                fill
                sizes={idx === 0 ? "(max-width: 768px) 80vw, 40vw" : "(max-width: 768px) 30vw, 15vw"}
                className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover/card:scale-[1.04]"
              />
            </button>
          ))}
        </div>
      )}

      {/* Details */}
      <div className={cn("flex flex-1 flex-col gap-4 px-2 pb-2", wide && "md:px-0 md:pr-6")}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-display text-2xl leading-tight md:text-[1.75rem]">{unit.name}</h3>
            {facts.length > 0 && (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {facts.map((f, i) => (
                  <span key={f} className="inline-flex items-center gap-1.5">
                    {i === 1 && unit.capacity ? <Users className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                    {f}
                  </span>
                ))}
              </p>
            )}
          </div>
          {unit.price_per_night != null && (
            <p className="shrink-0 text-right leading-tight">
              <span className="block text-xl font-bold tabular-nums">{formatPeso(unit.price_per_night)}</span>
              <span className="text-xs text-muted-foreground">per night</span>
            </p>
          )}
        </div>

        {unit.description && (
          <p className="line-clamp-3 max-w-[52ch] text-[0.95rem] leading-relaxed text-muted-foreground">
            {unit.description}
          </p>
        )}

        {photos.length > 0 && (
          <button
            type="button"
            onClick={(e) => onOpen(unit, 0, e.currentTarget)}
            className="pub-press mt-auto inline-flex h-11 w-fit items-center gap-2 rounded-full border border-[color:var(--pub-line-strong)] px-5 text-sm font-semibold transition-colors hover:border-[color:var(--color-accent)] hover:text-[color:var(--color-accent)]"
          >
            <Images className="h-4 w-4" aria-hidden="true" />
            View photos
            <span className="tabular-nums text-muted-foreground">({photos.length})</span>
          </button>
        )}
      </div>
    </article>
  );
}

function PhotoViewer({
  unit,
  startIndex,
  onClose,
}: {
  unit: PublicUnit;
  startIndex: number;
  onClose: () => void;
}) {
  const images = unit.unit_images;
  const [index, setIndex] = useState(startIndex);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (step: number) => setIndex((i) => (i + step + images.length) % images.length),
    [images.length],
  );

  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden"; // also pauses Lenis (autoToggle)
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [go, onClose]);

  // Keep the active thumbnail in view.
  useEffect(() => {
    const el = thumbs.current?.children[index] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  const current = images[index];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${unit.name} photos`}
      data-lenis-prevent
      className="ui-fade fixed inset-0 z-50 flex flex-col bg-[rgb(var(--pub-shadow)/0.97)] text-[color:var(--pub-on-photo)]"
    >
      <div className="flex h-16 shrink-0 items-center gap-4 px-4 sm:px-6">
        <p className="min-w-0 truncate font-semibold">{unit.name}</p>
        <p className="text-sm tabular-nums opacity-70" aria-live="polite">
          {index + 1} of {images.length}
        </p>
        <button
          ref={closeBtn}
          type="button"
          onClick={onClose}
          className="pub-press ml-auto grid h-11 w-11 place-items-center rounded-full bg-[rgb(255_255_255/0.1)] transition-colors hover:bg-[rgb(255_255_255/0.2)]"
          aria-label="Close photos"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div
        className="relative min-h-0 flex-1"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        <Image
          key={current.id}
          src={current.image_url}
          alt={current.caption ?? `${unit.name}, photo ${index + 1}`}
          fill
          sizes="100vw"
          className="ui-fade object-contain px-2 sm:px-20"
          priority
        />
        {images.length > 1 && (
          <>
            <ViewerArrow side="left" onClick={() => go(-1)} />
            <ViewerArrow side="right" onClick={() => go(1)} />
          </>
        )}
      </div>

      {current.caption && <p className="shrink-0 px-6 pt-3 text-center text-sm opacity-80">{current.caption}</p>}

      {images.length > 1 && (
        <div
          ref={thumbs}
          className="flex shrink-0 gap-2 overflow-x-auto px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] [scrollbar-width:none] sm:justify-center [&::-webkit-scrollbar]:hidden"
        >
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative h-14 w-20 shrink-0 overflow-hidden rounded-[10px] transition-opacity",
                i === index ? "opacity-100 ring-2 ring-[color:var(--pub-on-photo)]" : "opacity-45 hover:opacity-80",
              )}
            >
              <Image src={img.image_url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ViewerArrow({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      className={cn(
        "pub-press absolute top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-[rgb(255_255_255/0.1)] transition-colors hover:bg-[rgb(255_255_255/0.2)] sm:grid",
        side === "left" ? "left-4" : "right-4",
      )}
    >
      <Icon className="h-6 w-6" />
    </button>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
