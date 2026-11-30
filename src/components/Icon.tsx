// Responsive contract: one Lodgebit UI icon, same at every width (`size`, default 20px). Drawn
// on a 24px grid with stroke 2, round caps and joins, stroke = currentColor, so it takes the
// colour of its text. `active` adds the brand's orange dot (the "you are here" marker): only
// the current nav item shows it. Sources: src/assets/icons/<name>.svg.
// Not to be confused with Astryx's Icon (@astryxdesign/core/Icon), which wraps icon components.

import { cn } from "@/lib/utils";

export type IconName =
  | "dashboard"
  | "calendar"
  | "bookings"
  | "scanContracts"
  | "units"
  | "residences"
  | "newBooking";

interface IconDef {
  body: React.ReactNode;
  /** Where the active dot sits. */
  dot?: { cx: number; cy: number; r: number };
}

const ICONS: Record<IconName, IconDef> = {
  dashboard: {
    body: <path d="M3 20 H21 M5.5 20 V11 L12 5 L18.5 11 V20" />,
    dot: { cx: 12, cy: 12, r: 1.8 },
  },
  calendar: {
    body: (
      <>
        <rect x="3.5" y="5" width="17" height="15" rx="3" />
        <path d="M3.5 10 H20.5 M8 3 V6.5 M16 3 V6.5" />
      </>
    ),
    dot: { cx: 15.5, cy: 15, r: 1.8 },
  },
  bookings: {
    body: (
      <>
        <rect x="5" y="4.5" width="14" height="16" rx="2.5" />
        <path d="M9 3.5 H15 V6 H9 Z M8.5 11 H15.5 M8.5 15 H12.5" />
      </>
    ),
    dot: { cx: 15.5, cy: 15, r: 1.6 },
  },
  scanContracts: {
    body: <path d="M4 8 V4.5 H8 M16 4.5 H20 V8 M20 16 V19.5 H16 M8 19.5 H4 V16 M7.5 10 H13 M7.5 14 H11" />,
    dot: { cx: 15.5, cy: 14, r: 1.6 },
  },
  units: {
    body: <path d="M3.5 20.5 H20.5 M7 20.5 V5.5 a2 2 0 0 1 2 -2 H15 a2 2 0 0 1 2 2 V20.5" />,
    dot: { cx: 14, cy: 12.5, r: 1.6 },
  },
  residences: {
    body: <path d="M3 20.5 H21 M5 20.5 V8 L10 5 V20.5 M10 9 H19 V20.5 M13 13 H16 M13 16.5 H16" />,
    dot: { cx: 7.5, cy: 12, r: 1.5 },
  },
  newBooking: {
    body: <path d="M3 20 H21 M5.5 20 V11 L12 5 L18.5 11 V20 M12 10.5 V16.5 M9 13.5 H15" />,
  },
};

interface IconProps {
  name: IconName;
  /** Show the orange dot (the active nav item only). */
  active?: boolean;
  size?: number;
  className?: string;
}

export function Icon({ name, active = false, size = 20, className }: IconProps) {
  const { body, dot } = ICONS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {body}
      {active && dot && <circle cx={dot.cx} cy={dot.cy} r={dot.r} fill="var(--lb-orange)" stroke="none" />}
    </svg>
  );
}
