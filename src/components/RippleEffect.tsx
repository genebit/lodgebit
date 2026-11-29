"use client";

import { useEffect } from "react";

/**
 * App-wide "waves" press feedback: a ripple spreads from the pointer inside whatever clickable
 * element was pressed (buttons, links, tabs, menu items, list rows, calendar chips).
 *
 * - One delegated `pointerdown` listener; nothing to add per component.
 * - The ripple is a temporary child of the pressed element, clipped to its box and corners
 *   (`border-radius: inherit`), tinted with the element's own text color (`currentColor`), so it
 *   reads on teal buttons, ghost buttons and dark nav alike.
 * - Skipped under `prefers-reduced-motion`, for disabled controls, for form fields that cannot
 *   hold children, and inside anything marked `data-no-ripple`.
 * - Opt in a custom clickable element with `data-ripple`.
 */
const CLICKABLE = [
  "button",
  "a[href]",
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="menuitemradio"]',
  '[role="menuitemcheckbox"]',
  '[role="option"]',
  ".rbc-event",
  "[data-ripple]",
].join(",");

const NO_CHILDREN = new Set(["INPUT", "TEXTAREA", "SELECT", "IMG", "VIDEO", "IFRAME"]);
const DURATION_MS = 550;

export default function RippleEffect() {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function onPointerDown(event: PointerEvent) {
      if (reducedMotion.matches || event.button !== 0) return;
      const target = (event.target as Element | null)?.closest?.(CLICKABLE) as HTMLElement | null;
      if (!target || NO_CHILDREN.has(target.tagName) || target.closest("[data-no-ripple]")) return;
      if (target.matches(':disabled, [aria-disabled="true"]')) return;

      const rect = target.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;

      // The host clips the wave to the element; it needs a positioned parent.
      const restorePosition = getComputedStyle(target).position === "static";
      if (restorePosition) target.style.position = "relative";

      const host = document.createElement("span");
      host.className = "ripple-host";
      host.setAttribute("aria-hidden", "true");

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));
      const wave = document.createElement("span");
      wave.className = "ripple-wave";
      wave.style.width = wave.style.height = `${radius * 2}px`;
      wave.style.left = `${x - radius}px`;
      wave.style.top = `${y - radius}px`;

      host.appendChild(wave);
      target.appendChild(host);

      window.setTimeout(() => {
        host.remove();
        if (restorePosition && !target.querySelector(":scope > .ripple-host")) {
          target.style.position = "";
        }
      }, DURATION_MS);
    }

    document.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    return () => document.removeEventListener("pointerdown", onPointerDown, { capture: true });
  }, []);

  return null;
}
