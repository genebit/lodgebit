// Captures the README snapshots as WebP into public/images/snapshots/<name>.webp: the admin on
// desktop (light, plus a few in dark), the admin on a phone, and the guest site.
//
// Run against a running app (pnpm dev) with the e2e test admin's credentials:
//   set -a; . ./.env.e2e.local; set +a; node scripts/capture-readme-snapshots.mjs
// Optional: BASE_URL (default http://localhost:3000).
//
// Privacy: the README is public, so every guest name and contact the bookings API returns is
// replaced with a made-up one before each capture (scripts/lib/capture.mjs). Review the
// output images before committing them anyway.

import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { BASE_URL, PHONE_CONTEXT, capture, chromium, credentials, newContext, signIn } from "./lib/capture.mjs";

const OUT = path.resolve("public/images/snapshots");
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };

async function firstResidencePath(page) {
  await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const href = await page.locator('a[href^="/r/"]').first().getAttribute("href");
  if (!href) throw new Error("No residence link on /");
  return href;
}

async function main() {
  credentials();
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const out = (name) => path.join(OUT, `${name}.webp`);
  const browser = await chromium.launch();

  // Guest site and sign-in (signed out, always light).
  {
    const context = await newContext(browser, DESKTOP, "light");
    const page = await context.newPage();
    const residence = await firstResidencePath(page);
    await capture(page, "/", out("public-directory"), { width: 1600, signedIn: false });
    await capture(page, residence, out("public-residence"), { width: 1600, signedIn: false });
    await capture(page, "/admin/login", out("login"), { width: 1600, signedIn: false });
    await context.close();

    const phone = await newContext(browser, PHONE_CONTEXT, "light");
    const phonePage = await phone.newPage();
    await capture(phonePage, residence, out("phone-public-residence"), { width: 600, signedIn: false });
    await phone.close();
  }

  // Admin, desktop, light.
  {
    const context = await newContext(browser, DESKTOP, "light");
    const page = await context.newPage();
    await signIn(page);
    const shots = {
      dashboard: "/admin/dashboard",
      calendar: "/admin/calendar",
      bookings: "/admin/bookings",
      "new-booking": "/admin/bookings/new",
      units: "/admin/units",
      residences: "/admin/residences",
      ocr: "/admin/ocr",
      logs: "/admin/logs",
    };
    for (const [name, route] of Object.entries(shots)) await capture(page, route, out(name), { width: 1600 });
    await context.close();
  }

  // Admin, desktop, dark.
  {
    const context = await newContext(browser, DESKTOP, "dark");
    const page = await context.newPage();
    await signIn(page);
    await capture(page, "/admin/dashboard", out("dashboard-dark"), { width: 1600 });
    await capture(page, "/admin/account", out("account-dark"), { width: 1600 });
    await context.close();
  }

  // Admin, phone, light.
  {
    const context = await newContext(browser, PHONE_CONTEXT, "light");
    const page = await context.newPage();
    await signIn(page);
    await capture(page, "/admin/dashboard", out("phone-dashboard"), { width: 600 });
    await capture(page, "/admin/bookings", out("phone-bookings"), { width: 600 });
    await context.close();
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
