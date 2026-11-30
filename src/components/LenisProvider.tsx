"use client";

import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Smooth wheel scrolling for the guest site. Touch keeps native scrolling. In-page anchor
 * links (#bookings, #location) glide to their section and stop below the fixed nav.
 * `autoToggle` pauses Lenis whenever <html> gets `overflow: hidden` (the photo viewer sets
 * it), so the page behind an overlay does not move.
 */
export default function LenisProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      anchors: { offset: -88 },
      autoToggle: true,
    });

    let frame = 0;
    function raf(time: number) {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    }
    frame = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
