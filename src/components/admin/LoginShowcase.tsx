// Responsive contract (login page showcase; the login page is always light):
// - An isometric desk of real Lodgebit screens (captured by scripts/capture-login-screens.mjs
//   into public/images/login/) lies in a strict, static grid around a laptop that shows the
//   dashboard. Everything is sized in container units (--u, a fraction of the scene width),
//   so the scene scales with its box; the edges fade out.
// - lg and up: fills the left half. Below lg: a short banner above the form, with the desk
//   drawn larger relative to the box and the laptop centred (CSS in globals.css).
// - Grid: 6 columns x 7 rows of 16:10 tiles, one pitch everywhere (tile + 120u gap). Screens
//   follow SHOTS[(col + 2 * row) % 6], so no two neighbours repeat.
// - Devices: a laptop on column 2 (the dashboard on its open lid), a portrait
//   tablet lying left of it (calendar) and a phone lying at its front right (bookings), all
//   with real captures at their own sizes. Tiles fill the desk right up to the devices and
//   behind the laptop's lid (which hides them); only cells where a tile would peek out from
//   under a device lying flat are left empty (EMPTY).
// - Images are served unoptimized: the captures are already sized WebP (~60 KB each).
// - No motion. Decorative: one accessible name on the scene.

import Image from "next/image";
import { cn } from "@/lib/utils";

type Shot =
  | "dashboard"
  | "calendar"
  | "bookings"
  | "new-booking"
  | "units"
  | "residences"
  | "tablet-calendar"
  | "phone-bookings";

const SHOTS: Shot[] = ["calendar", "bookings", "units", "new-booking", "residences", "dashboard"];
const COLS = 6;
const ROWS = 7;
/** "col,row" cells left empty where a tile would peek out from under a device lying on it. */
const EMPTY = new Set([
  "2,4", // in front of the laptop's keyboard (tiles behind the lid stay: the lid hides them)
  "1,3", "1,4", // the tablet, left of the laptop
  "3,4", // the phone, front right of the laptop
]);

const CELLS = Array.from({ length: ROWS * COLS }, (_, i) => {
  const row = Math.floor(i / COLS);
  const col = i % COLS;
  return EMPTY.has(`${col},${row}`) ? null : SHOTS[(col + 2 * row) % SHOTS.length];
});

/** Intrinsic size of each capture (desktop shots are 1600 x 1000). */
const SIZE: Partial<Record<Shot, [number, number]>> = {
  "tablet-calendar": [900, 1295],
  "phone-bookings": [600, 1298],
};

function ShotImage({ shot, sizes, priority }: { shot: Shot; sizes: string; priority?: boolean }) {
  const [width, height] = SIZE[shot] ?? [1600, 1000];
  return (
    <Image
      src={`/images/login/${shot}.webp`}
      alt=""
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      // Already-sized WebP files (scripts/capture-login-screens.mjs): served as is, so the
      // showcase never waits on the image optimizer.
      unoptimized
      className="block h-full w-full object-cover object-left-top"
    />
  );
}

export function LoginShowcase({ className }: { className?: string }) {
  return (
    <div
      role="img"
      aria-label="Lodgebit on a laptop, a tablet and a phone, surrounded by its dashboard, calendar, bookings, units and residences screens"
      className={cn("ls-scene", className)}
    >
      <div className="ls-desk">
        <div className="ls-grid">
          {CELLS.map((shot, i) =>
            shot ? (
              <div key={i} className="ls-tile">
                <ShotImage shot={shot} sizes="(min-width: 1024px) 20vw, 30vw" />
              </div>
            ) : (
              <div key={i} aria-hidden="true" />
            ),
          )}
        </div>

        <div className="ls-device ls-tablet">
          <div className="ls-device-screen">
            <ShotImage shot="tablet-calendar" sizes="(min-width: 1024px) 18vw, 30vw" />
          </div>
        </div>
        <div className="ls-device ls-phone">
          <div className="ls-device-screen">
            <ShotImage shot="phone-bookings" sizes="(min-width: 1024px) 9vw, 15vw" />
          </div>
        </div>

        <div className="ls-laptop-shadow" />
        <div className="ls-laptop">
          <div className="ls-base">
            <div className="ls-keys" />
            <div className="ls-pad" />
          </div>
          <div className="ls-lid">
            <div className="ls-screen">
              <ShotImage shot="dashboard" sizes="(min-width: 1024px) 36vw, 60vw" priority />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
