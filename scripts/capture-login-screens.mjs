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

import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// playwright-core is not a direct dependency; it comes with the e2e runner's web engine.
const require = createRequire(import.meta.url);
const webEngine = require.resolve("@e2e-dev/web");
const { chromium } = createRequire(webEngine)("playwright-core");

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const EMAIL = process.env.E2E_USER_ADMIN_USERNAME;
const PASSWORD = process.env.E2E_USER_ADMIN_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.error("Set E2E_USER_ADMIN_USERNAME and E2E_USER_ADMIN_PASSWORD (see .env.e2e.local).");
  process.exit(1);
}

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

const FAKE_NAMES = [
  "Marites Dela Cruz",
  "Jomar Villanueva",
  "Kristine Abad",
  "Paolo Reyes",
  "Angelica Ramos",
  "Rodel Manalo",
  "Bea Santiago",
  "Carlo Mendoza",
  "Liza Navarro",
  "Enrico Bautista",
  "Trisha Garcia",
  "Noel Fernandez",
];

const HIDE_DEV_CHROME = `
  nextjs-portal, [data-nextjs-toast], #page-preloader, .lb-overlay { display: none !important; }
  *, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; caret-color: transparent !important; }
`;

/** Test-account and dev-only strings swapped for showcase-friendly ones. */
const STATIC_SWAPS = [
  ["Playwright E2E", "Andrea Lim"],
  ["playwright@lodgebit.test", "andrea@lodgebit.test"],
  [new URL(BASE_URL).host, "Opens in a new tab"],
];

async function anonymize(page) {
  await page.evaluate(async ({ fakeNames, staticSwaps }) => {
    const res = await fetch("/api/bookings");
    if (!res.ok) throw new Error(`GET /api/bookings ${res.status}`);
    const rows = await res.json();
    const map = new Map();
    let i = 0;
    for (const b of rows) {
      const name = (b.guest_name ?? "").trim();
      if (name && !map.has(name)) map.set(name, fakeNames[i++ % fakeNames.length]);
      const contact = (b.guest_contact ?? "").trim();
      if (contact && !map.has(contact)) map.set(contact, "0917 482 1936");
    }
    for (const [real, fake] of staticSwaps) map.set(real, fake);
    // Longest first, so "Juan Dela Cruz" is replaced before "Juan".
    const pairs = [...map.entries()].sort((a, b) => b[0].length - a[0].length);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      let text = node.nodeValue;
      for (const [real, fake] of pairs) if (text.includes(real)) text = text.split(real).join(fake);
      if (text !== node.nodeValue) node.nodeValue = text;
    }
    for (const el of document.querySelectorAll("[title],[aria-label]")) {
      for (const attr of ["title", "aria-label"]) {
        let v = el.getAttribute(attr);
        if (!v) continue;
        for (const [real, fake] of pairs) if (v.includes(real)) v = v.split(real).join(fake);
        el.setAttribute(attr, v);
      }
    }
  }, { fakeNames: FAKE_NAMES, staticSwaps: STATIC_SWAPS });
}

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
    // The phone lying on the desk; a phone user agent, so the layout picks the phone shell.
    context: {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    },
    width: 600,
    shots: { "phone-bookings": "/admin/bookings" },
  },
];

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();

  for (const device of DEVICES) {
    const context = await browser.newContext({ ...device.context, colorScheme: "light", reducedMotion: "reduce" });
    await context.addInitScript(() => localStorage.setItem("theme", "light"));
    const page = await context.newPage();

    await page.goto(`${BASE_URL}/admin/login`);
    await page.fill('input[name="email"]', EMAIL);
    await page.fill('input[name="password"]', PASSWORD);
    await Promise.all([page.waitForURL("**/admin/dashboard", { timeout: 30_000 }), page.click('button[type="submit"]')]);

    for (const [name, route] of Object.entries(device.shots)) {
      await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
      await page.addStyleTag({ content: HIDE_DEV_CHROME });
      await page.waitForTimeout(800);
      await anonymize(page);
      const png = await page.screenshot({ type: "png" });
      const file = path.join(OUT, `${name}.webp`);
      await sharp(png).resize({ width: device.width }).webp({ quality: 82 }).toFile(file);
      console.log("wrote", path.relative(process.cwd(), file));
    }
    await context.close();
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
