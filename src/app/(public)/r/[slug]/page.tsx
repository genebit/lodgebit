// Responsive contract (guest residence page, /r/[slug]). Light only, 1320px max content width.
// - Hero: an inset photo card filling the first screen (100svh, 560-960px), name, address
//   and the two CTAs bottom-left over a scrim. A facts card (starting rate, units, guests)
//   overlaps its bottom edge: full width below sm, right-aligned from sm.
// - Intro: the description as a large statement beside a two-photo collage (lg); stacked below.
// - Stays: UnitGallery (snap row on phones, grid from md).
// - Amenities + inclusions: a two-panel bento from lg (7/5), stacked below.
// - Availability: heading column + calendar side by side from xl, stacked below.
// - Location: map with an overlay card from md; the card drops below the map on phones.
// - Contact: a teal closing panel with the Messenger CTA, then a light footer.
// - Phones get a bottom action bar (ResidenceNav), so the footer pads for it below md.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin, MessageCircle, Navigation } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import AvailabilityCalendar from "@/components/public/AvailabilityCalendar";
import UnitGallery, { type PublicUnit } from "@/components/public/UnitGallery";
import ResidenceNav from "@/components/public/ResidenceNav";
import RevealObserver from "@/components/public/RevealObserver";
import { amenityIcon } from "@/components/public/amenity-icon";
import { formatPeso, manilaToday } from "@/components/public/format";
import { BrandLogo, BrandMark } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";

interface ResidenceFull {
  id: string;
  name: string;
  slug: string | null;
  description: string | null;
  address: string | null;
  facebook_page_id: string | null;
  latitude: number | null;
  longitude: number | null;
  cover_image_url: string | null;
  residence_amenities: { id: string; name: string }[];
  residence_inclusions: { id: string; description: string }[];
}

interface UnitRow extends Omit<PublicUnit, "unit_images"> {
  unit_images: { id: string; image_url: string; is_cover: boolean; sort_order: number | null; caption: string | null }[];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("residences")
    .select("name, description, address, cover_image_url")
    .eq("slug", slug)
    .maybeSingle();
  const r = data as Pick<ResidenceFull, "name" | "description" | "address" | "cover_image_url"> | null;
  if (!r) return { title: "Residence" };
  const description = r.description ?? (r.address ? `Transient stay at ${r.address}.` : undefined);
  return {
    title: r.name,
    description,
    openGraph: {
      title: r.name,
      description,
      images: r.cover_image_url ? [{ url: r.cover_image_url }] : undefined,
    },
  };
}

export default async function ResidencePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const today = manilaToday();

  const { data: residenceData } = await supabase
    .from("residences")
    .select(
      "id, name, slug, description, address, facebook_page_id, latitude, longitude, cover_image_url, residence_amenities(id, name), residence_inclusions(id, description)",
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!residenceData) notFound();
  const residence = residenceData as ResidenceFull;

  const { data: unitsData } = await supabase
    .from("units")
    .select(
      "id, name, unit_type, capacity, price_per_night, description, floor_location, unit_images(id, image_url, is_cover, sort_order, caption)",
    )
    .eq("residence_id", residence.id)
    .eq("is_available", true)
    .order("name");

  const units: PublicUnit[] = ((unitsData ?? []) as UnitRow[]).map((u) => ({
    ...u,
    unit_images: [...u.unit_images]
      .sort(
        (a, b) => (b.is_cover ? 1 : 0) - (a.is_cover ? 1 : 0) || (a.sort_order ?? 999) - (b.sort_order ?? 999),
      )
      .map(({ id, image_url, caption }) => ({ id, image_url, caption })),
  }));

  // Only this residence's units: night-level availability, no guest details.
  const unitIds = units.map((u) => u.id);
  const { data: bookingsData } = unitIds.length
    ? await supabase
        .from("bookings")
        .select("unit_id, check_in, check_out")
        .in("unit_id", unitIds)
        .in("status", ["confirmed", "pending"])
        .is("deleted_at", null)
        .gte("check_out", today)
    : { data: [] };
  const bookings = (bookingsData ?? []) as { unit_id: string; check_in: string; check_out: string }[];

  const amenities = residence.residence_amenities;
  const inclusions = residence.residence_inclusions;
  const messengerHref = residence.facebook_page_id
    ? `https://m.me/${residence.facebook_page_id}`
    : "https://facebook.com";

  const allPhotos = units.flatMap((u) => u.unit_images.map((img) => img.image_url));
  const heroImage = residence.cover_image_url ?? allPhotos[0] ?? null;
  const otherPhotos = allPhotos.filter((url) => url !== heroImage);
  const collage = [otherPhotos[0], otherPhotos[Math.floor(otherPhotos.length / 2)]].filter(
    (url, i, arr): url is string => !!url && arr.indexOf(url) === i,
  );
  const closingPhoto = otherPhotos[otherPhotos.length - 1] ?? heroImage;

  const prices = units.map((u) => u.price_per_night).filter((p): p is number => p != null && p > 0);
  const capacities = units.map((u) => u.capacity).filter((c): c is number => c != null && c > 0);
  const facts = [
    prices.length ? { value: formatPeso(Math.min(...prices)), label: "a night, starting rate" } : null,
    units.length ? { value: String(units.length), label: units.length === 1 ? "private unit" : "private units" } : null,
    capacities.length ? { value: `Up to ${Math.max(...capacities)}`, label: "guests per unit" } : null,
  ].filter((f): f is { value: string; label: string } => f !== null);

  const hasCoords = residence.latitude != null && residence.longitude != null;
  const place = hasCoords ? `${residence.latitude},${residence.longitude}` : residence.address;
  const hasAmenities = amenities.length > 0 || inclusions.length > 0;

  const navLinks = [
    { label: "Stays", href: "#gallery" as const },
    ...(hasAmenities ? [{ label: "Amenities", href: "#amenities" as const }] : []),
    { label: "Availability", href: "#bookings" as const },
    ...(place ? [{ label: "Location", href: "#location" as const }] : []),
  ];

  const longDescription = (residence.description?.length ?? 0) > 220;

  return (
    <div className="min-h-[100dvh] overflow-x-clip">
      <RevealObserver />
      <ResidenceNav name={residence.name} links={navLinks} messengerHref={messengerHref} />

      <main>
        {/* Hero */}
        <section id="hero" className="px-2 pt-2 sm:px-3 sm:pt-3">
          <div className="relative isolate flex h-[calc(100svh-0.5rem)] max-h-[960px] min-h-[560px] flex-col justify-end overflow-hidden rounded-[28px] bg-primary sm:h-[calc(100svh-0.75rem)] sm:rounded-[32px]">
            {heroImage ? (
              <Image
                src={heroImage}
                alt={`${residence.name}, exterior`}
                fill
                priority
                sizes="100vw"
                className="pub-hero-photo -z-10 object-cover"
              />
            ) : (
              <div className="absolute inset-0 -z-10 grid place-items-center text-[color:var(--pub-on-photo)] opacity-15">
                <BrandMark size={220} className="text-current" />
              </div>
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgb(var(--pub-shadow)/0.82)_0%,rgb(var(--pub-shadow)/0.3)_42%,rgb(var(--pub-shadow)/0)_68%,rgb(var(--pub-shadow)/0.32)_100%)]"
            />

            <div className="mx-auto w-full max-w-[1320px] px-5 pb-24 text-[color:var(--pub-on-photo)] sm:px-8 sm:pb-28 lg:pb-32">
              <h1 className="font-display pub-rise max-w-[15ch] text-[clamp(2.75rem,8.5vw,6.25rem)] leading-[0.95] tracking-[-0.035em] text-balance">
                {residence.name}
              </h1>
              {residence.address && (
                <p
                  className="pub-rise mt-5 flex max-w-[46ch] items-start gap-2 text-[0.95rem] leading-snug opacity-90 sm:text-base"
                  style={{ "--reveal-delay": "120ms" } as React.CSSProperties}
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {residence.address}
                </p>
              )}
              <div
                className="pub-rise mt-8 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap"
                style={{ "--reveal-delay": "220ms" } as React.CSSProperties}
              >
                <a
                  href="#bookings"
                  className="pub-press inline-flex h-12 items-center justify-center rounded-full bg-[var(--pub-on-photo)] px-4 text-[0.95rem] font-semibold sm:px-6 text-[color:var(--lb-ink)] hover:bg-[var(--lb-mist)]"
                >
                  Check availability
                </a>
                <a
                  href={messengerHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-press inline-flex h-12 items-center justify-center gap-2 rounded-full border border-[rgb(255_255_255/0.4)] bg-[rgb(255_255_255/0.1)] px-4 text-[0.95rem] sm:px-6 font-semibold backdrop-blur-md hover:bg-[rgb(255_255_255/0.2)]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Message us
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Facts, overlapping the hero's bottom edge */}
        {facts.length > 0 && (
          <div className="relative z-10 mx-auto -mt-14 max-w-[1320px] px-5 sm:-mt-16 sm:px-8">
            <dl
              className="pub-rise grid rounded-[24px] bg-card p-2 shadow-[0_1px_0_var(--color-border),0_24px_48px_-24px_rgb(var(--pub-shadow)/0.4)] sm:ml-auto sm:w-fit"
              style={
                { "--reveal-delay": "320ms", gridTemplateColumns: `repeat(${facts.length}, minmax(0, 1fr))` } as React.CSSProperties
              }
            >
              {facts.map((f, i) => (
                <div key={f.label} className={cn("px-3 py-3 sm:px-7 sm:py-4", i > 0 && "border-l border-border")}>
                  <dt className="sr-only">{f.label}</dt>
                  <dd className="font-display text-xl leading-tight tabular-nums whitespace-nowrap sm:text-2xl">{f.value}</dd>
                  <dd className="mt-1 text-xs leading-snug text-muted-foreground sm:text-sm">{f.label}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {/* Intro */}
        {residence.description && (
          <section aria-label="About" className="mx-auto max-w-[1320px] px-5 pt-20 sm:px-8 md:pt-28">
            <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
              <div data-reveal className={cn("lg:col-span-6", collage.length === 0 && "lg:col-span-9")}>
                <p
                  className={cn(
                    "text-pretty",
                    longDescription
                      ? "max-w-[60ch] text-lg leading-relaxed text-muted-foreground md:text-xl"
                      : "font-display max-w-[18ch] text-[clamp(2rem,5vw,3.75rem)] leading-[1.04] tracking-[-0.03em]",
                  )}
                >
                  {residence.description}
                </p>
              </div>
              {collage.length > 0 && (
                <div data-reveal className="relative pb-10 lg:col-span-6 lg:pb-14" style={{ "--reveal-delay": "120ms" } as React.CSSProperties}>
                  <div className="relative ml-auto aspect-[4/5] w-[74%] overflow-hidden rounded-[28px] bg-[var(--lb-mist)] md:aspect-[5/4] md:w-[70%] lg:aspect-[4/5]">
                    <Image src={collage[0]} alt={`Inside ${residence.name}`} fill sizes="(max-width: 1024px) 70vw, 34vw" className="object-cover" />
                  </div>
                  {collage[1] && (
                    <div className="absolute bottom-0 left-0 aspect-square w-[46%] overflow-hidden rounded-[22px] bg-[var(--lb-mist)] ring-[6px] ring-[color:var(--pub-paper)] md:w-[38%] lg:w-[44%]">
                      <Image src={collage[1]} alt={`Another view of ${residence.name}`} fill sizes="(max-width: 1024px) 45vw, 22vw" className="object-cover" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* Stays */}
        <section id="gallery" className="scroll-mt-20 pt-24 md:pt-32">
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
            <SectionHeading
              title="Choose your stay"
              body={
                units.length > 1
                  ? `${units.length} private units, each with its own photos. Open any photo to see the whole place.`
                  : "Open any photo to see the whole place."
              }
            />
            <div className="mt-10 md:mt-12">
              <UnitGallery units={units} />
            </div>
          </div>
        </section>

        {/* Amenities + inclusions */}
        {hasAmenities && (
          <section id="amenities" aria-label="Amenities" className="mx-auto max-w-[1320px] scroll-mt-20 px-5 pt-24 sm:px-8 md:pt-32">
            <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
              {amenities.length > 0 && (
                <div
                  data-reveal
                  className={cn(
                    "rounded-[32px] bg-card p-7 shadow-[0_1px_0_var(--color-border)] sm:p-10",
                    inclusions.length > 0 ? "lg:col-span-7" : "lg:col-span-12",
                  )}
                >
                  <h2 className="font-display text-[clamp(1.75rem,3.5vw,2.5rem)] leading-tight tracking-[-0.02em]">Amenities</h2>
                  <ul className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
                    {amenities.map((a) => {
                      const Icon = amenityIcon(a.name);
                      return (
                        <li key={a.id} className="flex items-center gap-4">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[var(--pub-open)] text-[color:var(--color-accent)]">
                            <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                          </span>
                          <span className="font-medium leading-snug">{a.name}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {inclusions.length > 0 && (
                <div
                  id="inclusions"
                  data-reveal
                  style={{ "--reveal-delay": "100ms" } as React.CSSProperties}
                  className={cn(
                    "relative isolate overflow-hidden rounded-[32px] bg-primary p-7 text-primary-foreground sm:p-10",
                    amenities.length > 0 ? "lg:col-span-5" : "lg:col-span-12",
                  )}
                >
                  <div
                    aria-hidden="true"
                    className="absolute -top-24 -right-24 -z-10 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(255_255_255/0.16),transparent_70%)]"
                  />
                  <h2 className="font-display text-[clamp(1.75rem,3.5vw,2.5rem)] leading-tight tracking-[-0.02em]">
                    Included in every stay
                  </h2>
                  <ul className="mt-8 space-y-5">
                    {inclusions.map((item) => {
                      const Icon = amenityIcon(item.description);
                      return (
                        <li key={item.id} className="flex items-start gap-4">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[rgb(255_255_255/0.12)]">
                            <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                          </span>
                          <span className="pt-2.5 leading-snug opacity-95">{item.description}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Availability */}
        <section id="bookings" className="mx-auto max-w-[1320px] scroll-mt-20 px-5 pt-24 sm:px-8 md:pt-32">
          <div className="grid gap-10 xl:grid-cols-12 xl:gap-12">
            <div data-reveal className="xl:col-span-4">
              <div className="xl:sticky xl:top-28">
                <SectionHeading
                  title="Check the dates"
                  className="xl:text-5xl"
                  body="Each square is one night. Check-out days stay open for the next guest. Message us with your dates to reserve."
                />
                <a
                  href={messengerHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-press mt-8 hidden h-12 items-center gap-2 rounded-full bg-primary px-6 text-[0.95rem] font-semibold text-primary-foreground hover:bg-[var(--pub-teal-hover)] md:inline-flex"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Message us
                </a>
              </div>
            </div>
            <div data-reveal className="xl:col-span-8" style={{ "--reveal-delay": "100ms" } as React.CSSProperties}>
              <AvailabilityCalendar units={units.map(({ id, name }) => ({ id, name }))} bookings={bookings} today={today} />
            </div>
          </div>
        </section>

        {/* Location */}
        {place && (
          <section id="location" className="mx-auto max-w-[1320px] scroll-mt-20 px-5 pt-24 sm:px-8 md:pt-32">
            <SectionHeading title="Where you'll stay" />
            <div data-reveal className="relative mt-10 md:mt-12">
              <div className="h-[360px] overflow-hidden rounded-[32px] bg-[var(--lb-mist)] sm:h-[440px] lg:h-[540px]">
                <iframe
                  title={`Map showing ${residence.name}`}
                  loading="lazy"
                  src={`https://www.google.com/maps?q=${encodeURIComponent(place)}&output=embed`}
                  className="h-full w-full border-0"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <div className="mt-4 rounded-[24px] bg-card p-6 shadow-[0_1px_0_var(--color-border),0_24px_48px_-24px_rgb(var(--pub-shadow)/0.45)] md:absolute md:bottom-6 md:left-6 md:mt-0 md:max-w-sm">
                <p className="font-display text-xl leading-tight">{residence.name}</p>
                {residence.address && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{residence.address}</p>}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pub-press mt-5 inline-flex h-11 items-center gap-2 rounded-full border border-[color:var(--pub-line-strong)] px-5 text-sm font-semibold hover:border-[color:var(--color-accent)] hover:text-[color:var(--color-accent)]"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  Get directions
                </a>
              </div>
            </div>
          </section>
        )}

        {/* Contact */}
        <section id="contact" className="mx-auto max-w-[1320px] px-5 pt-24 sm:px-8 md:pt-32">
          <div
            data-reveal
            className="relative isolate grid overflow-hidden rounded-[32px] bg-primary text-primary-foreground lg:grid-cols-2"
          >
            <div className="order-2 flex flex-col justify-center p-8 sm:p-12 lg:order-1 lg:p-16">
              <h2 className="font-display max-w-[16ch] text-[clamp(2.25rem,5vw,4rem)] leading-[1] tracking-[-0.035em] text-balance">
                Stay at {residence.name}
              </h2>
              <p className="mt-5 max-w-[42ch] text-base leading-relaxed opacity-85 sm:text-lg">
                Send your dates and the number of guests on Messenger. The host confirms the rate and your booking.
              </p>
              <a
                href={messengerHref}
                target="_blank"
                rel="noopener noreferrer"
                className="pub-press mt-8 inline-flex h-12 w-fit items-center gap-2 rounded-full bg-[var(--pub-on-photo)] px-6 text-[0.95rem] font-semibold text-[color:var(--lb-ink)] hover:bg-[var(--lb-mist)]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Message us
                <ArrowUpRight className="h-4 w-4 opacity-60" aria-hidden="true" />
              </a>
            </div>
            {closingPhoto && (
              <div className="relative order-1 aspect-[16/10] lg:order-2 lg:aspect-auto lg:min-h-[460px]">
                <Image src={closingPhoto} alt={`${residence.name}`} fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1320px] flex-col gap-6 px-5 pt-16 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-end sm:justify-between sm:px-8 md:pb-12">
        <div>
          <p className="font-display text-lg">{residence.name}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} {residence.name}
          </p>
        </div>
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          Listed on
          <BrandLogo size={18} />
        </Link>
      </footer>
    </div>
  );
}

function SectionHeading({ title, body, className }: { title: string; body?: string; className?: string }) {
  return (
    <div data-reveal>
      <h2 className={cn("font-display text-[clamp(2.25rem,5.5vw,4rem)] leading-[1] tracking-[-0.035em] text-balance", className)}>
        {title}
      </h2>
      {body && <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-muted-foreground md:text-lg">{body}</p>}
    </div>
  );
}
