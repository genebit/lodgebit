"use client";

/*
 * Responsive contract (navigation indicator): same at every width. While a client navigation
 * is pending, a 2px accent bar sits on the top edge of the viewport and a small Spinner pill
 * floats top-center. Nothing covers or dims the page, and it never takes pointer events.
 *
 * Start: a plain left click on a same-origin link to a different path or query. (Patching
 * history.pushState does not work: the App Router calls it after the new page commits, so it
 * marks the end of a navigation, not the start.)
 * End: the pathname or search params change, or MAX_PENDING_MS passes (a link whose click
 * never navigates must not leave the indicator up).
 */
import { useEffect, useState, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Spinner } from "@astryxdesign/core/Spinner";

/** Navigations that finish faster than this never show the indicator. */
const SHOW_DELAY_MS = 150;
/** Give up on a navigation that has not finished by now. */
const MAX_PENDING_MS = 15_000;

function isInternalNavigation(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const anchor = (event.target as Element | null)?.closest?.("a[href]");
  if (!(anchor instanceof HTMLAnchorElement)) return false;
  if (anchor.hasAttribute("download")) return false;
  if (anchor.target && anchor.target !== "_self") return false;

  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  // Same path and query (including hash-only links): nothing will load.
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

function NavigationLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const location = `${pathname}?${searchParams.toString()}`;
  const [prevLocation, setPrevLocation] = useState(location);
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);

  // Navigation complete: hide the indicator (state adjusted during render, not in an effect)
  if (prevLocation !== location) {
    setPrevLocation(location);
    setPending(false);
    setVisible(false);
  }

  // Capture phase, so it runs before next/link's onClick calls preventDefault().
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (isInternalNavigation(event)) setPending(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (!pending) return;
    const show = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    const giveUp = setTimeout(() => {
      setPending(false);
      setVisible(false);
    }, MAX_PENDING_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(giveUp);
    };
  }, [pending]);

  if (!visible) return null;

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
