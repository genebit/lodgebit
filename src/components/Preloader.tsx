"use client";

// Responsive contract: the Lodgebit preloader, same at every width. `Preloader` is the brand
// mark drawn in one line: the house draws itself, the orange timer ring draws round and its
// dot pops, then both erase (2.6s loop), over "Loading..." with dots that fill in.
// `PreloaderOverlay` centres it full screen over the app background (fixed, above the app),
// fades it in, then out over 200ms before it unmounts. Colours come from the brand kit tokens
// --lb-mark, --lb-orange and --lb-ink (globals.css), which switch for dark mode. Under
// prefers-reduced-motion the finished mark and "Loading..." show still.
// Used by the root layout (initial load: PreloaderDismiss hides it once React has mounted,
// with an inline script on window load as the no-JS fallback) and by NavigationLoader (page
// changes that take longer than a moment).

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function Preloader({ className }: { className?: string }) {
  return (
    <div className={cn("lb-preloader", className)} role="status" aria-label="Loading">
      <svg
        viewBox="0 0 120 120"
        width="96"
        height="96"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path
          className="lb-draw"
          pathLength={100}
          d="M18 98 H102 M30 98 V56 L60 28 L90 56 V98 M52 98 V80 a8 8 0 0 1 16 0 V98"
          stroke="var(--lb-mark)"
          strokeWidth={4}
          strokeDasharray={100}
        />
        <circle
          className="lb-ring"
          cx="60"
          cy="58"
          r="8"
          stroke="var(--lb-orange)"
          strokeWidth={3.5}
          pathLength={100}
          strokeDasharray={100}
          transform="rotate(-90 60 58)"
        />
        <circle className="lb-pop" cx="60" cy="58" r="2.6" fill="var(--lb-orange)" />
      </svg>
      <span className="lb-text">
        Loading<i>.</i>
        <i>.</i>
        <i>.</i>
      </span>
    </div>
  );
}

/**
 * The preloader full screen over the app background. Fades in when it mounts; when
 * `isVisible` turns false it fades out over 200ms, then unmounts.
 */
export function PreloaderOverlay({ isVisible }: { isVisible: boolean }) {
  const [isMounted, setIsMounted] = useState(isVisible);
  // Shown again: mount now (adjusted during render, not in an effect).
  if (isVisible && !isMounted) setIsMounted(true);

  useEffect(() => {
    if (isVisible || !isMounted) return;
    const timer = setTimeout(() => setIsMounted(false), 200);
    return () => clearTimeout(timer);
  }, [isVisible, isMounted]);

  if (!isMounted) return null;
  return (
    <div className="lb-overlay" data-hidden={isVisible ? undefined : ""}>
      <Preloader />
    </div>
  );
}

/**
 * Hides the initial-load overlay (#page-preloader in the root layout) as soon as React has
 * mounted, instead of waiting for window load. Window load waits for every image, iframe and
 * pending request, so one slow or hanging request (a stale service worker, a cold image
 * optimizer, a dev rebuild) used to leave "Loading..." up indefinitely. Runs on every mount
 * and re-queries the node, so it also hides a #page-preloader that React re-created on the
 * client after a hydration mismatch. The inline script's hide on window load stays as the
 * fallback when JavaScript fails.
 */
export function PreloaderDismiss() {
  useEffect(() => {
    let frame = requestAnimationFrame(() => {
      // Second frame: the hydrated page has painted once under the overlay.
      frame = requestAnimationFrame(() => {
        const el = document.getElementById("page-preloader");
        if (!el || el.style.display === "none") return;
        el.setAttribute("data-hidden", "");
        window.setTimeout(() => {
          el.style.display = "none";
        }, 250);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return null;
}

/**
 * Development only: unregisters any service worker left on this origin by an earlier
 * production build (next-pwa writes public/sw.js; `pnpm dev` does not register one). A
 * leftover worker keeps intercepting requests with stale caching rules and can leave the
 * page waiting on requests. Renders nothing; does nothing in production.
 */
export function DevServiceWorkerReset() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "development" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) registration.unregister();
    });
  }, []);
  return null;
}
