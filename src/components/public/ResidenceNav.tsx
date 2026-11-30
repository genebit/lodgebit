"use client";

// Responsive contract (guest residence page):
// - Top bar, all widths: fixed, 64px. Over the hero photo it is see-through with light text;
//   once the hero has scrolled under it, it turns into a frosted light bar with dark text.
// - md and up: a labelled "Message us" button; from lg the section links sit beside it
//   (the one in view is underlined).
// - Below md: name plus a round Messenger button only. A bottom action bar ("Check
//   availability", "Message us") slides up once the hero is gone and slides away again over
//   the closing contact panel. It pads by the home-indicator inset.

import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface NavLink {
  label: string;
  href: `#${string}`;
}

interface ResidenceNavProps {
  name: string;
  links: NavLink[];
  messengerHref: string;
}

export default function ResidenceNav({ name, links, messengerHref }: ResidenceNavProps) {
  const [overHero, setOverHero] = useState(true);
  const [contactInView, setContactInView] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const hero = document.getElementById("hero");
    const contact = document.getElementById("contact");
    const observers: IntersectionObserver[] = [];

    if (hero) {
      const io = new IntersectionObserver(([e]) => setOverHero(e.isIntersecting), {
        rootMargin: "-64px 0px 0px 0px",
      });
      io.observe(hero);
      observers.push(io);
    }
    if (contact) {
      const io = new IntersectionObserver(([e]) => setContactInView(e.isIntersecting));
      io.observe(contact);
      observers.push(io);
    }

    // The section crossing the middle band of the viewport is the "current" one.
    const sections = links
      .map((l) => document.getElementById(l.href.slice(1)))
      .filter((el): el is HTMLElement => el !== null);
    const spy = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(`#${e.target.id}`);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((s) => spy.observe(s));
    observers.push(spy);

    return () => observers.forEach((o) => o.disconnect());
  }, [links]);

  const solid = !overHero;

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,color] duration-300",
          solid
            ? "bg-[var(--pub-glass)] text-foreground shadow-[0_1px_0_var(--color-border),0_8px_24px_-16px_rgb(var(--pub-shadow)/0.35)] backdrop-blur-xl backdrop-saturate-150"
            : "text-[color:var(--pub-on-photo)]",
        )}
      >
        {/* Same insets as the hero (card inset + content padding), so the bar lines up with
            the hero text. Over the hero it drops down inside the photo card, clear of its
            rounded edge; once solid it sits flush in the 64px bar. */}
        <nav
          aria-label="Page sections"
          className={cn(
            "mx-auto flex h-16 max-w-[calc(1320px+1.5rem)] items-center gap-4 px-7 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-11",
            !solid && "translate-y-4 sm:translate-y-5",
          )}
        >
          <a
            href="#hero"
            className="font-display min-w-0 truncate text-lg leading-none tracking-tight sm:text-xl"
          >
            {name}
          </a>

          <ul className="ml-auto hidden items-center gap-1 lg:flex">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  aria-current={active === l.href ? "location" : undefined}
                  className={cn(
                    "relative rounded-full px-3.5 py-2 text-[0.95rem] font-medium transition-colors",
                    "after:absolute after:inset-x-3.5 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300",
                    "hover:after:scale-x-100 aria-[current=location]:after:scale-x-100",
                    solid ? "text-muted-foreground hover:text-foreground aria-[current=location]:text-foreground" : "opacity-85 hover:opacity-100",
                  )}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <a
            href={messengerHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "pub-press ml-auto inline-flex h-11 shrink-0 items-center gap-2 rounded-full text-sm font-semibold transition-colors md:px-5 lg:ml-2",
              "w-11 justify-center md:w-auto",
              solid
                ? "bg-primary text-primary-foreground hover:bg-[var(--pub-teal-hover)]"
                : "bg-[var(--pub-on-photo)] text-[color:var(--lb-ink)] hover:bg-[var(--lb-mist)]",
            )}
          >
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="sr-only md:not-sr-only">Message us</span>
          </a>
        </nav>
      </header>

      {/* Phone action bar */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t border-border bg-[var(--pub-glass)] px-4 pt-3 backdrop-blur-xl backdrop-saturate-150 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:hidden",
          "pb-[calc(0.75rem+env(safe-area-inset-bottom))]",
          !overHero && !contactInView ? "translate-y-0" : "translate-y-full",
        )}
        aria-hidden={overHero || contactInView}
      >
        <div className="grid grid-cols-2 gap-3">
          <a
            href="#bookings"
            tabIndex={overHero || contactInView ? -1 : undefined}
            className="pub-press inline-flex h-12 items-center justify-center rounded-full border border-[color:var(--pub-line-strong)] text-sm font-semibold text-foreground"
          >
            Check availability
          </a>
          <a
            href={messengerHref}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={overHero || contactInView ? -1 : undefined}
            className="pub-press inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Message us
          </a>
        </div>
      </div>
    </>
  );
}
