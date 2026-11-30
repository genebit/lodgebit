"use client";

import { useSyncExternalStore } from "react";

/**
 * The `presentation` for Astryx Selector and DropdownMenu: a bottom sheet only on a narrow touch
 * screen (a phone held upright), the anchored popover everywhere else.
 *
 * Astryx's own `presentation="adaptive"` also opens a sheet on any touch screen shorter than
 * 500px, so a tablet or phone in landscape got a sheet too. Opening that sheet in landscape
 * crashed Chrome's renderer ("Aw, Snap!") in the installed PWA on an Android tablet, so landscape
 * and tablets get the popover, which works there.
 *
 * Server and hydrating renders answer "popover", the same as Astryx's adaptive default.
 */
const NARROW_TOUCH = "(width < 768px) and (pointer: coarse)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(NARROW_TOUCH);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useSheetPresentation(): "bottom-sheet" | "popover" {
  const isNarrowTouch = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW_TOUCH).matches,
    () => false,
  );
  return isNarrowTouch ? "bottom-sheet" : "popover";
}
