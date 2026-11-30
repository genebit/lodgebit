// Responsive contract (guest index, /). Light only, 1320px max content width.
// - Header: the Lodgebit logo, 64px.
// - Intro: left-aligned heading and one line of copy.
// - Residences: one column below md, two from md, three from xl. A lone residence becomes
//   one wide card (photo left, details right) from md. Only published residences (with a
//   slug) are listed; each card shows its starting nightly rate when units have prices.

import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Building2, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { BrandLogo, BrandMark } from "@/components/BrandLogo";
import RevealObserver from "@/components/public/RevealObserver";
import { formatPeso } from "@/components/public/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Places to stay",
  description: "Transient homes you can book by message. See rooms, open dates and locations.",
};

interface ResidenceSummary {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  description: string | null;
  cover_image_url: string | null;
  units: { price_per_night: number | null; is_available: boolean }[];
}

export default async function LodgebitIndexPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("residences")
    .select("id, name, slug, address, description, cover_image_url, units(price_per_night, is_available)")
    .not("slug", "is", null)
    .order("name");

  const residences = (data ?? []) as ResidenceSummary[];
  const single = residences.length === 1;

  return (
    <div className="min-h-[100dvh]">
      <RevealObserver />
      <header className="mx-auto flex h-16 max-w-[1320px] items-center px-5 sm:px-8">
        <Link href="/" aria-label="Lodgebit home">
          <BrandLogo size={24} />
        </Link>
      </header>

      <main className="mx-auto max-w-[1320px] px-5 pb-24 sm:px-8">
        <div className="pt-10 pb-12 md:pt-16 md:pb-16">
          <h1 className="font-display pub-rise max-w-[14ch] text-[clamp(2.75rem,7vw,5.5rem)] leading-[0.98] tracking-[-0.035em] text-balance">
            Places to stay
          </h1>
          <p
            className="pub-rise mt-5 max-w-[46ch] text-lg leading-relaxed text-muted-foreground"
            style={{ "--reveal-delay": "120ms" } as React.CSSProperties}
          >
            Transient homes you can book by message. Pick one to see its units, open dates and location.
          </p>
        </div>

        {residences.length === 0 ? (
          <div className="ui-enter rounded-[32px] border border-dashed border-[color:var(--pub-line-strong)] px-6 py-20 text-center">
            <Building2 className="mx-auto h-9 w-9 text-muted-foreground" aria-hidden="true" />
            <p className="mt-4 text-lg font-semibold">No residences are listed yet.</p>
            <p className="mt-1 text-muted-foreground">Published residences will show up here.</p>
          </div>
        ) : (
          <ul className={cn("grid gap-5 md:gap-6", !single && "md:grid-cols-2 xl:grid-cols-3")}>
            {residences.map((r, i) => {
              const prices = r.units
                .filter((u) => u.is_available && u.price_per_night != null && u.price_per_night > 0)
                .map((u) => u.price_per_night as number);
              const from = prices.length ? Math.min(...prices) : null;
              return (
                <li key={r.id} data-reveal style={{ "--reveal-delay": `${(i % 3) * 90}ms` } as React.CSSProperties}>
                  <Link
                    href={`/r/${r.slug}`}
                    className={cn(
                      "group pub-press flex h-full flex-col gap-5 rounded-[28px] bg-card p-3 shadow-[0_1px_0_var(--color-border),0_18px_40px_-28px_rgb(var(--pub-shadow)/0.45)] active:scale-[0.99]",
                      single && "md:grid md:grid-cols-[1.4fr_1fr] md:items-center md:gap-10 md:p-4",
                    )}
                  >
                    <div className={cn("relative aspect-[4/3] overflow-hidden rounded-[20px] bg-primary", single && "md:aspect-[16/10]")}>
                      {r.cover_image_url ? (
                        <Image
                          src={r.cover_image_url}
                          alt={r.name}
                          fill
                          priority={i === 0}
                          sizes={single ? "(max-width: 768px) 100vw, 60vw" : "(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"}
                          className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-[color:var(--pub-on-photo)] opacity-25">
                          <BrandMark size={72} className="text-current" />
                        </div>
                      )}
                    </div>
                    <div className={cn("flex flex-1 flex-col gap-3 px-2 pb-2", single && "md:px-0 md:pr-8")}>
                      <div className="flex items-start justify-between gap-4">
                        <h2
                          className={cn(
                            "font-display leading-tight tracking-[-0.02em]",
                            single ? "text-[clamp(1.75rem,3.5vw,2.75rem)]" : "text-2xl",
                          )}
                        >
                          {r.name}
                        </h2>
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[color:var(--pub-line-strong)] transition-colors group-hover:border-transparent group-hover:bg-primary group-hover:text-primary-foreground">
                          <ArrowUpRight className="h-[18px] w-[18px]" aria-hidden="true" />
                        </span>
                      </div>
                      {r.address && (
                        <p className="flex items-start gap-1.5 text-sm leading-snug text-muted-foreground">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {r.address}
                        </p>
                      )}
                      {r.description && (
                        <p className="line-clamp-2 max-w-[48ch] leading-relaxed text-muted-foreground">{r.description}</p>
                      )}
                      {from != null && (
                        <p className="mt-auto pt-2">
                          <span className="text-sm text-muted-foreground">From </span>
                          <span className="font-bold tabular-nums">{formatPeso(from)}</span>
                          <span className="text-sm text-muted-foreground"> a night</span>
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <footer className="mx-auto max-w-[1320px] border-t border-border px-5 py-8 text-sm text-muted-foreground sm:px-8">
        &copy; {new Date().getFullYear()} Lodgebit
      </footer>
    </div>
  );
}
