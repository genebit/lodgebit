# Lodgebit

**Lodgebit** is a booking management platform for transient homes, built with Next.js 16. One admin panel manages many residences, and each residence gets its own public page where guests can see units, open dates and the location, then message to book. Prices are in PHP (₱).

<p align="center">
  <img src="public/images/snapshots/dashboard.webp" alt="Lodgebit admin dashboard" width="100%" />
</p>

<details>
<summary><strong>System Snapshots</strong></summary>
<br>

**Sign in.** Credentials or Google, beside a showcase of the admin.

<img src="public/images/snapshots/login.webp" alt="Admin sign-in page" width="100%" />

**Calendar.** Every stay across your residences, colored by status.

<img src="public/images/snapshots/calendar.webp" alt="Booking calendar" width="100%" />

**Bookings.** Searchable, filterable by status, with bulk actions.

<img src="public/images/snapshots/bookings.webp" alt="Bookings list" width="100%" />

**New booking.** A three-step form (guest, stay, payment) that a contract scan can fill in.

<img src="public/images/snapshots/new-booking.webp" alt="New booking form" width="100%" />

**Scan contracts.** Read booking details from a photo of a signed contract.

<img src="public/images/snapshots/ocr.webp" alt="Contract scanning" width="100%" />

**Units and residences.**

<img src="public/images/snapshots/units.webp" alt="Units" width="100%" />
<img src="public/images/snapshots/residences.webp" alt="Residences" width="100%" />

**Booking logs.** An audit trail of every booking change.

<img src="public/images/snapshots/logs.webp" alt="Booking logs" width="100%" />

**Dark mode and account preferences.** Avatar, theme, text size and frame color, per admin.

<img src="public/images/snapshots/dashboard-dark.webp" alt="Dashboard in dark mode" width="100%" />
<img src="public/images/snapshots/account-dark.webp" alt="Account preferences" width="100%" />

**Guest site.** The residence directory and a residence page.

<img src="public/images/snapshots/public-directory.webp" alt="Public residence directory" width="100%" />
<img src="public/images/snapshots/public-residence.webp" alt="Public residence page" width="100%" />

**On a phone.** The admin uses a bottom tab bar; the guest site is built for phones first.

<p>
  <img src="public/images/snapshots/phone-dashboard.webp" alt="Dashboard on a phone" width="32%" />
  <img src="public/images/snapshots/phone-bookings.webp" alt="Bookings on a phone" width="32%" />
  <img src="public/images/snapshots/phone-public-residence.webp" alt="Residence page on a phone" width="32%" />
</p>

</details>

---

## Features

- **Multi-residence support:** manage multiple properties from one admin panel.
- **Public pages:** a residence directory at `/` and a page per residence at `/r/[slug]`, with units, amenities, a night-based availability calendar, a photo gallery and the location.
- **Dashboard:** revenue, bookings and occupancy by week, month, year or all time, with a button to hide amounts and a shareable performance story image.
- **Booking calendar and list:** month views, status tabs, search, bulk status changes and soft deletes with an audit log.
- **OCR contract scanning:** extract booking details from contract photos via Google Cloud Vision.
- **Facebook posting:** post bookings to a residence's Facebook Page via the Meta Graph API.
- **Account preferences:** each admin picks an avatar, light, dark or system theme, text size and frame color.
- **Mobile first:** a phone layout with a bottom tab bar, and large touch targets throughout.
- **PWA:** installable on phones via `next-pwa`.
- **Google Sign-in:** OAuth login for admins (only pre-registered emails are allowed).

---

## Tech Stack

<p align="left">
  <a href="https://go-skill-icons.vercel.app/">
    <img src="https://go-skill-icons.vercel.app/api/icons?i=nextjs,react,typescript,tailwindcss,supabase,postgresql,authjs,gcp,facebook,pwa,vercel" />
  </a>
</p>

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.2 (App Router, Server Components), React 19.2 |
| Auth | NextAuth v5 (Credentials + Google OAuth, JWT sessions) |
| Database | Supabase (PostgreSQL) |
| Storage | Supabase Storage |
| UI | Astryx design system (`@astryxdesign/core`) + Tailwind CSS v4 |
| Fonts | Figtree (body), Bricolage Grotesque (headings) |
| Charts and calendars | Recharts, react-big-calendar, react-day-picker |
| Map | Leaflet with OpenStreetMap (admin), Google Maps embed (public) |
| PWA | next-pwa |
| OCR | Google Cloud Vision API |
| Social | Meta Graph API |
| Tests | e2e (Playwright-based end-to-end runner) |

---

## Local Setup

### 1. Clone and install

The project uses **pnpm**.

```bash
git clone <repo-url>
cd lodgebit
pnpm install
```

### 2. Environment variables

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only) |
| `AUTH_SECRET` | Random secret for NextAuth JWT; generate with `openssl rand -base64 32` |
| `AUTH_URL` | Full base URL (e.g. `http://localhost:3000`) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_CLOUD_VISION_API_KEY` | Google Cloud Vision API key (for OCR) |
| `META_PAGE_ACCESS_TOKEN` | Optional. Fallback Facebook Page access token, used when a residence has no token of its own |

`.env.example` also lists `META_APP_ID` and `META_APP_SECRET`. The app does not read them; they are only needed in the Meta developer console when generating a token (see step 5).

### 3. Supabase setup

**Run the database migration** in the Supabase SQL editor (`src/database/migration.sql`). There is no migration tool, so when the schema changes, run the new statements by hand (for example the `admin_preferences` table behind the account page).

**Create the following Storage buckets** in Supabase → Storage:

| Bucket | Access | Purpose |
|--------|--------|---------|
| `unit-images` | Public | Unit gallery photos |
| `residence-covers` | Public | Hero cover images for public pages |
| `guest-ids` | Private | Guest ID photo uploads |
| `contracts` | Private | Contract scan uploads |

### 4. Create the first admin

Lodgebit uses **bcrypt** to hash passwords. You must never insert plain-text passwords into the database.

#### Option A: Supabase SQL editor (uses pgcrypto)

The `pgcrypto` extension is enabled by default on Supabase. Run this directly in the SQL editor:

```sql
INSERT INTO admins (full_name, email, password_hash, role)
VALUES (
  'Your Name',
  'you@example.com',
  crypt('yourpassword', gen_salt('bf')),
  'super_admin'
);
```

`gen_salt('bf')` generates a bcrypt salt (blowfish). `crypt()` hashes the password against it. This is compatible with the `bcryptjs` verification used by the app.

#### Option B: Generate the hash locally with Node.js

If you prefer to generate the hash outside of Supabase:

```bash
node -e "const b = require('bcryptjs'); b.hash('yourpassword', 10).then(h => console.log(h));"
```

Then insert the printed hash directly:

```sql
INSERT INTO admins (full_name, email, password_hash, role)
VALUES (
  'Your Name',
  'you@example.com',
  '$2a$10$...',   -- paste the hash from the command above
  'super_admin'
);
```

#### Adding more admins

Use the same SQL `INSERT` for each additional admin. To give Google Sign-in access, insert the admin row with any placeholder `password_hash`; the password is never used when signing in via Google:

```sql
INSERT INTO admins (full_name, email, password_hash, role)
VALUES (
  'Another Admin',
  'colleague@example.com',
  crypt(gen_random_uuid()::text, gen_salt('bf')),  -- random unusable password
  'admin'
);
```

> **Roles:** `super_admin` and `admin` are stored on each admin, but the app does not restrict anything by role yet.

### 5. Facebook Page Integration

Facebook posting requires a **Page Access Token** and the correct **Page ID** stored in Supabase per residence. Follow these steps exactly; order matters.

#### Step 1: Create a Meta App

1. Go to [Meta for Developers](https://developers.facebook.com) → **My Apps → Create App**
2. Choose **Business** type, name it (e.g. `Lodgebit`)
3. Note the **App ID** and **App Secret** from Settings → Basic

#### Step 2: Generate a Page Access Token (never expires)

Page Access Tokens generated from a **long-lived user token** do not expire. Page tokens generated from a short-lived token expire in 1 hour.

1. Go to **Tools → Graph API Explorer**
2. Select your app (e.g. `Lodgebit`) under **Meta App**
3. Under **User or Page**, keep **your user account** selected
4. Under **Permissions**, add: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`
5. Click **Generate Access Token** → approve the OAuth dialog
6. Click the **ⓘ info icon** next to the token → **Open in Access Token Debugger** → **Extend Access Token** → copy the 60-day user token
7. Go back to Graph API Explorer → **manually paste** the 60-day token into the Access Token field
8. Open the **User or Page** dropdown → under **Page Access Tokens** → click your Page name
9. Copy the token now shown in the Access Token field
10. Paste it into the **Access Token Debugger** and confirm Type = **Page** and Expires = **Never** (or ~60 days if the app is in Development mode)

> **Note:** The "Never" expiry only applies to apps in **Live mode** (requires Meta app review). In Development mode, tokens expire after ~60 days. Set a reminder to refresh before expiry.

#### Step 3: Get the correct Page ID

In the Access Token Debugger, copy the **Page ID** shown next to your page name (e.g. `1099355329923830`). Do **not** use a personal profile ID.

#### Step 4: Update the Page ID

In the admin, open **Residences**, edit the residence and update its Facebook Page ID.

---

### 6. Google OAuth (Sign-in with Google)

1. Create a project at [Google Cloud Console](https://console.cloud.google.com)
2. Enable the **Google+ API** or **People API**
3. Create OAuth 2.0 credentials (Web application)
4. Add authorized redirect URI: `http://localhost:3000/api/auth/callback/google`
5. Copy Client ID and Client Secret to `.env.local`

> Only users whose email already exists in the `admins` table can sign in with Google.

### 7. Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the residence directory.
Admin panel: [http://localhost:3000/admin](http://localhost:3000/admin)

---

## Scripts

| Command | What it does |
|---------|--------------|
| `pnpm dev` | Dev server (Turbopack; the PWA service worker is off in development) |
| `pnpm build` | Production build (`next build --webpack`; webpack is required because `next-pwa` does not work with Turbopack) |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint |
| `pnpm exec tsc --noEmit` | Typecheck |
| `pnpm test:e2e` | End-to-end tests (`tests/*.e2e.ts`); admin tests need the test account's credentials in `.env.e2e.local` |
| `node scripts/generate-brand-icons.mjs` | Regenerate the favicon and app icon exports from `src/assets/icons` |
| `node scripts/capture-readme-snapshots.mjs` | Recapture the README snapshots from a running app (see below) |

### Updating the snapshots

The snapshots in `public/images/snapshots/` (and the login page showcase in `public/images/login/`) are captured from the running app. Guest names, contacts and admin names are replaced with made-up ones before each capture.

```bash
pnpm dev   # in another terminal
set -a; . ./.env.e2e.local; set +a
node scripts/capture-readme-snapshots.mjs   # README
node scripts/capture-login-screens.mjs      # login page showcase
```

Review the images before committing them.

---

## URL Structure

| URL | Description |
|-----|-------------|
| `/` | Residence directory (lists all residences) |
| `/r/[slug]` | Public page for a specific residence |
| `/admin` | Redirects to `/admin/dashboard` |
| `/admin/login` | Admin sign-in (credentials or Google) |
| `/admin/dashboard` | Revenue, bookings and occupancy |
| `/admin/calendar` | Booking calendar |
| `/admin/bookings` | All bookings (`/admin/bookings/new` to add one) |
| `/admin/ocr` | Scan and parse booking contracts |
| `/admin/units` | Manage units per residence |
| `/admin/residences` | Manage residences |
| `/admin/facebook` | Facebook post history |
| `/admin/logs` | Booking change audit log |
| `/admin/account` | Avatar, theme, text size and frame color |

---

## Deployment (Vercel)

1. Push the repo to GitHub
2. Import into [Vercel](https://vercel.com)
3. Add all environment variables from `.env.example` in the Vercel project settings
4. Update `AUTH_URL` to your production domain (e.g. `https://yourdomain.com`)
5. Add your production domain to Google OAuth authorized redirect URIs

> The build command is `next build --webpack`, because `next-pwa` is incompatible with Turbopack.
