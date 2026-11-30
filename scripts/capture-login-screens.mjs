// Captures the admin screens shown in the login page's showcase (src/components/admin/
// LoginShowcase.tsx) as WebP, in light mode (the login page is always light), into
// public/images/login/<name>.webp.
//
// Run against a running app (pnpm dev) with the e2e test admin's credentials:
//   set -a; . ./.env.e2e.local; set +a; node scripts/capture-login-screens.mjs
// Optional: BASE_URL (default http://localhost:3000).
//
// Privacy: the login page is public, so before each capture every guest name and contact
// that the bookings API returns is replaced in the page text with a made-up name. Review the
// output images before committing them anyway.

import { mkdir } from "node:fs/promises";
import path from "node:path";
import { PHONE_CONTEXT, capture, chromium, credentials, newContext, signIn } from "./lib/capture.mjs";

const OUT = path.resolve("public/images/login");

/** Desktop shots, name -> route: 1440x900 (16:10) at 2x. Device shots are in DEVICES. */
const SHOTS = {
  dashboard: "/admin/dashboard",
  calendar: "/admin/calendar",
  bookings: "/admin/bookings",
  "new-booking": "/admin/bookings/new",
  units: "/admin/units",
  residences: "/admin/residences",
};

/**
 * One browser context per device. Each signs in, then captures its routes as
 * public/images/login/<name>.webp, resized to `width` px.
 */
const DEVICES = [
  {
    // Laptop screen and the desk tiles. 1600px wide: the largest tile renders under 800 CSS px.
    context: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
    width: 1600,
    shots: SHOTS,
  },
  {
    // The tablet lying on the desk (iPad Air portrait).
    context: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    width: 900,
    shots: { "tablet-calendar": "/admin/calendar" },
  },
  {
    // The phone lying on the desk.
    context: PHONE_CONTEXT,
    width: 600,
    shots: { "phone-bookings": "/admin/bookings" },
  },
];

async function main() {
  credentials();
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();

  for (const device of DEVICES) {
    const context = await newContext(browser, device.context, "light");
    const page = await context.newPage();
    await signIn(page);
    for (const [name, route] of Object.entries(device.shots)) {
      await capture(page, route, path.join(OUT, `${name}.webp`), { width: device.width });
    }
    await context.close();
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
