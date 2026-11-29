"use client";

/*
 * Responsive contract (navigation indicator): same at every width. While a client navigation
 * is pending, a 2px accent bar sits on the top edge of the viewport and a small Spinner pill
 * floats top-center. Nothing covers or dims the page, and it never takes pointer events.
 */
import { useEffect, useRef, useState, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Spinner } from "@astryxdesign/core/Spinner";

function NavigationLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navDoneRef = useRef(true);
  const location = `${pathname}?${searchParams.toString()}`;
  const [prevLocation, setPrevLocation] = useState(location);

  // Navigation complete: hide the indicator (state adjusted during render, not in an effect)
  if (prevLocation !== location) {
    setPrevLocation(location);
    setLoading(false);
  }
  useEffect(() => {
    navDoneRef.current = true;
  }, [location]);

  // Patch history.pushState to detect navigation start
  useEffect(() => {
    const original = window.history.pushState.bind(window.history);

    window.history.pushState = (...args) => {
      original(...args);
      navDoneRef.current = false;
      // Cancel any previous pending timer (rapid clicks)
      if (timerRef.current) clearTimeout(timerRef.current);
      // setTimeout(0) defers outside React's sync cycle.
      // navDoneRef prevents showing the loader if the pathname
      // already changed before this fires (instant/prefetched routes).
      timerRef.current = setTimeout(() => {
        if (!navDoneRef.current) setLoading(true);
      }, 0);
    };

    return () => {
      window.history.pushState = original;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!loading) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[9998]">
      <div className="h-0.5 w-full bg-primary" />
      <div className="mt-3 flex justify-center">
        <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-sm">
          <Spinner size="sm" aria-label="Loading page" />
        </div>
      </div>
    </div>
  );
}

export default function NavigationLoader() {
  return (
    <Suspense>
      <NavigationLoaderInner />
    </Suspense>
  );
}
