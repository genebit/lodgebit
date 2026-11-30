// Shared helpers for the screenshot scripts (capture-login-screens.mjs,
// capture-readme-snapshots.mjs): a Playwright browser, admin sign-in, dev-chrome hiding and
// guest-data anonymizing. The captures end up in public/ or the README, so every guest name and
// contact is swapped for a made-up one before the screenshot.

import { createRequire } from "node:module";
import sharp from "sharp";

// playwright-core is not a direct dependency; it comes with the e2e runner's web engine.
const require = createRequire(import.meta.url);
const webEngine = require.resolve("@e2e-dev/web");
export const { chromium } = createRequire(webEngine)("playwright-core");

export const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";

/** The e2e test admin's credentials (.env.e2e.local); exits when they are missing. */
export function credentials() {
  const email = process.env.E2E_USER_ADMIN_USERNAME;
  const password = process.env.E2E_USER_ADMIN_PASSWORD;
  if (!email || !password) {
    console.error("Set E2E_USER_ADMIN_USERNAME and E2E_USER_ADMIN_PASSWORD (see .env.e2e.local).");
    process.exit(1);
  }
  return { email, password };
}

export const PHONE_CONTEXT = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  // A phone user agent, so the admin layout server-renders the phone shell.
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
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

/** A context with the given color scheme, applied before the first paint. */
export async function newContext(browser, options, mode = "light") {
  const context = await browser.newContext({ ...options, colorScheme: mode, reducedMotion: "reduce" });
  await context.addInitScript((m) => localStorage.setItem("theme", m), mode);
  return context;
}

export async function signIn(page) {
  const { email, password } = credentials();
  await page.goto(`${BASE_URL}/admin/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([page.waitForURL("**/admin/dashboard", { timeout: 30_000 }), page.click('button[type="submit"]')]);
}

/**
 * Replaces every guest name and contact the bookings API returns (and the test account's
 * name and email) in the page text and in title/aria-label attributes. Needs a signed-in page;
 * pass `signedIn: false` to apply only the static swaps.
 */
export async function anonymize(page, { signedIn = true } = {}) {
  await page.evaluate(
    async ({ fakeNames, staticSwaps, signedIn }) => {
      const map = new Map();
      if (signedIn) {
        const res = await fetch("/api/bookings");
        if (!res.ok) throw new Error(`GET /api/bookings ${res.status}`);
        const rows = await res.json();
        let i = 0;
        for (const b of rows) {
          const name = (b.guest_name ?? "").trim();
          if (name && !map.has(name)) map.set(name, fakeNames[i++ % fakeNames.length]);
          const contact = (b.guest_contact ?? "").trim();
          if (contact && !map.has(contact)) map.set(contact, "0917 482 1936");
        }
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
      // Admin names (the booking logs' "Admin" column): each distinct one gets a made-up name.
      const fakeAdmins = ["Andrea Lim", "Miguel Santos", "Joy Aquino"];
      const adminMap = new Map();
      for (const table of document.querySelectorAll("table")) {
        const headers = [...table.querySelectorAll("thead th, thead td")];
        const col = headers.findIndex((th) => th.textContent.trim() === "Admin");
        if (col < 0) continue;
        for (const row of table.querySelectorAll("tbody tr")) {
          const cell = row.children[col];
          const real = cell?.textContent.trim();
          if (!real || real === "—") continue;
          if (!adminMap.has(real)) adminMap.set(real, fakeAdmins[adminMap.size % fakeAdmins.length]);
          const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (node.nodeValue.includes(real)) node.nodeValue = node.nodeValue.split(real).join(adminMap.get(real));
          }
        }
      }
      for (const el of document.querySelectorAll("[title],[aria-label]")) {
        for (const attr of ["title", "aria-label"]) {
          let v = el.getAttribute(attr);
          if (!v) continue;
          for (const [real, fake] of pairs) if (v.includes(real)) v = v.split(real).join(fake);
          el.setAttribute(attr, v);
        }
      }
    },
    { fakeNames: FAKE_NAMES, staticSwaps: STATIC_SWAPS, signedIn },
  );
}

/** Opens a route, hides dev chrome, anonymizes, and writes a WebP `width` px wide. */
export async function capture(page, route, file, { width, signedIn = true } = {}) {
  await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: HIDE_DEV_CHROME });
  await page.waitForTimeout(800);
  await anonymize(page, { signedIn });
  const png = await page.screenshot({ type: "png" });
  await sharp(png).resize({ width }).webp({ quality: 82 }).toFile(file);
  console.log("wrote", file.replace(`${process.cwd()}/`, ""));
}
