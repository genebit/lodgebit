import type { Metadata, Viewport } from "next";
import "./layers.css"; // must be first: declares the cascade-layer order for Tailwind + Astryx
import "./globals.css";
import { cookies } from "next/headers";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Providers from "@/providers";
import PaceLoader from "@/components/PaceLoader";
import { DevServiceWorkerReset, Preloader, PreloaderDismiss } from "@/components/Preloader";
import { THEME_COOKIE, parseThemeCookie } from "@/lib/theme-cookie";

// Base font for all UI text and the wordmark (wired into the Astryx theme's
// --font-family-body token). Variable, so 500/600/700/800 all come from one file.
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  display: "swap",
});

// Heading font: Bricolage Grotesque, for page titles (`.font-display`, 800) and every Astryx
// Heading (the theme's --font-family-heading, 700). Variable (weight and optical size), so
// large headings get its display-size letterforms.
const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: "%s - Lodgebit",
    default: "Lodgebit",
  },
  description: "Multi-Residence Booking Management Platform",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Lodgebit",
  },
  // Brand kit icons (src/assets/icons, exported by scripts/generate-brand-icons.mjs). The SVG
  // favicon follows the browser's colour scheme; the PNGs and .ico are the light version.
  icons: {
    icon: [
      { url: "/favicon/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon.ico", sizes: "any" },
    ],
    apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" },
  },
};

export const viewport: Viewport = {
  // Brand kit: mist behind light chrome, the dark background behind dark chrome.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#E4EDF0" },
    { media: "(prefers-color-scheme: dark)", color: "#172429" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // Lets env(safe-area-inset-*) report the iPhone home-indicator and rounded-corner insets
  // (they are 0 without it). The phone tab bar, the sticky booking action bar, the content's
  // bottom padding and Astryx bottom sheets all pad by env(safe-area-inset-bottom).
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The light/dark mode this browser last showed (src/lib/theme-cookie.ts), so the server
  // renders the Astryx theme and <html> in that mode and nothing flips after hydration.
  const serverTheme = parseThemeCookie((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-theme={serverTheme}
      className={`${figtree.variable} ${bricolage.variable} scroll-smooth${serverTheme === "dark" ? " dark" : ""}`}
    >
      <head>
        {/* Apply theme synchronously before first paint (prevents a flash). The admin login
            page is always light, whatever the saved preference (see src/lib/theme.tsx). */}
        <script
          dangerouslySetInnerHTML={{
            // Also applies the admin's cached text size and frame color (src/lib/preferences.ts,
            // PreferencesProvider) on /admin, so they are right on the first paint too.
            __html: `(function(){var d=document.documentElement;var t=localStorage.getItem('theme')||'dark';if(t==='system')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';if(location.pathname.indexOf('/admin/login')===0)t='light';d.classList.toggle('dark',t==='dark');d.setAttribute('data-theme',t);if(location.pathname.indexOf('/admin')!==0)return;try{var p=JSON.parse(localStorage.getItem('lodgebit-prefs')||'{}');if(p.textSize)d.setAttribute('data-text-size',p.textSize);if(p.pageBackground)d.setAttribute('data-page-bg',p.pageBackground);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased" suppressHydrationWarning>
        {/* Initial-load preloader: the Lodgebit mark full screen over the app background, so
            the first render never flashes. Plain HTML plus an inline script, so it works before
            React hydrates: outside /admin and on /admin/login it is pinned light (the guest site
            and the login page are always light). It fades out (200ms) and is then set to
            display:none as soon as React has mounted (PreloaderDismiss); the inline script's
            hide on window load is the fallback when JavaScript fails. It stays in the DOM:
            React rendered it, and removing it behind React's back breaks later updates. */}
        <div id="page-preloader" className="lb-overlay" style={{ zIndex: 99999 }} suppressHydrationWarning>
          <Preloader />
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var el=document.getElementById('page-preloader');if(!el)return;if(location.pathname.indexOf('/admin')!==0||location.pathname.indexOf('/admin/login')===0)el.setAttribute('data-mode','light');function hide(){var n=document.getElementById('page-preloader');if(!n)return;n.setAttribute('data-hidden','');setTimeout(function(){n.style.display='none';},250);}function later(){requestAnimationFrame(function(){requestAnimationFrame(hide);});}if(document.readyState==='complete'){later();}else{window.addEventListener('load',later);}})();`,
          }}
        />
        {/* Hides #page-preloader once React has mounted (also after a client re-render), so a
            slow or hanging request cannot keep "Loading..." up. Dev: drops stale service workers. */}
        <PreloaderDismiss />
        <DevServiceWorkerReset />
        <PaceLoader />
        <Providers serverTheme={serverTheme}>{children}</Providers>
      </body>
    </html>
  );
}
