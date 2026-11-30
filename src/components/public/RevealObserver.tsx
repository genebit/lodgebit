"use client";

import { useEffect } from "react";

/**
 * Scroll reveal for the guest site. Server-rendered elements opt in with `data-reveal`
 * (and an optional `style={{ "--reveal-delay": "120ms" }}` to stagger); this marks each one
 * `data-shown` the first time it enters the viewport and the CSS in globals.css fades it up.
 * Without JavaScript, or with reduced motion, content is simply visible.
 */
export default function RevealObserver() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])"));
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.setAttribute("data-shown", ""));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-shown", "");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return null;
}
