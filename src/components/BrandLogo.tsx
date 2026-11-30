// Responsive contract: the Lodgebit logo, same at every width; `size` sets the mark's height
// and the wordmark scales with it. `BrandMark` is the T5 "short-stay timer" mark: a house
// (stroke = currentColor) with an orange ring that is 72% drawn, like a timer. `BrandLogo` is
// the mark beside the "Lodgebit" wordmark (Figtree 800, -0.02em). Both take their colour from
// --lb-mark: teal on light, band (#BFE0E2) on dark; pass `className` (e.g. text-white) to
// override, such as white on teal. Source SVG: src/assets/icons/logo-mark.svg.

import { cn } from "@/lib/utils";

/** Ring dash as absolute lengths: a 72% arc of r=7 (circumference 43.98). */
const RING_DASH = "31.67 12.31";

export function BrandMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="14 22 92 80"
      width={(size * 92) / 80}
      height={size}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0 text-[var(--lb-mark)]", className)}
    >
      <path
        d="M18 98 H102 M30 98 V56 L60 28 L90 56 V98 M53 98 V84 a7 7 0 0 1 14 0 V98"
        stroke="currentColor"
        strokeWidth={7}
      />
      <circle
        cx="60"
        cy="56"
        r="7"
        stroke="var(--lb-orange)"
        strokeWidth={4}
        strokeDasharray={RING_DASH}
        transform="rotate(-90 60 56)"
      />
    </svg>
  );
}

export function BrandLogo({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center text-[var(--lb-mark)]", className)} style={{ gap: size * 0.4 }}>
      <BrandMark size={size} className="text-current" />
      <span
        className="leading-none"
        style={{
          fontFamily: "var(--font-figtree), Figtree, sans-serif",
          fontWeight: 800,
          letterSpacing: "-0.02em",
          fontSize: size * 0.85,
        }}
      >
        Lodgebit
      </span>
    </span>
  );
}
