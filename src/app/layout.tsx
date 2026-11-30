import type { Metadata, Viewport } from "next";
import "./layers.css"; // must be first: declares the cascade-layer order for Tailwind + Astryx
import "./globals.css";
import { Bricolage_Grotesque, Gabarito } from "next/font/google";
import Providers from "@/providers";
import PaceLoader from "@/components/PaceLoader";

// Base font for all UI text (wired into the Astryx theme's --font-family-* tokens).
const gabarito = Gabarito({
  variable: "--font-gabarito",
  subsets: ["latin"],
  display: "swap",
});

// Display font: Bricolage Grotesque, only for big main headings (`.font-display`). Variable
// (weight and optical size), so large headings get its display-size letterforms.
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
  icons: {
    icon: [
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon/favicon.ico" },
    ],
    apple: "/favicon/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  // Brand palette: Mirage (light UI chrome follows the page; dark chrome uses Mirage).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#E4EEF0" },
    { media: "(prefers-color-scheme: dark)", color: "#16232A" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  // Lets env(safe-area-inset-*) report the iPhone home-indicator and rounded-corner insets
  // (they are 0 without it). The phone tab bar, the sticky booking action bar, the content's
  // bottom padding and Astryx bottom sheets all pad by env(safe-area-inset-bottom).
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${gabarito.variable} ${bricolage.variable} scroll-smooth`}>
      <head>
        <link rel="apple-touch-icon" href="/favicon/apple-touch-icon.png" />
        {/* Apply theme synchronously before first paint — prevents flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var t=localStorage.getItem('theme')||'dark';var d=document.documentElement;if(t==='dark')d.classList.add('dark');d.setAttribute('data-theme',t);})();`,
          }}
        />
      </head>
      <body className="font-sans antialiased" suppressHydrationWarning>
        {/* Preloader overlay — hides theme/render flash on load */}
        <div
          id="page-preloader"
          suppressHydrationWarning
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            backgroundColor: "#16232A",
            transition: "opacity 0.25s ease",
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){function hide(){var el=document.getElementById('page-preloader');if(!el)return;el.style.opacity='0';el.style.pointerEvents='none';}if(document.readyState==='complete'){requestAnimationFrame(function(){requestAnimationFrame(hide);});}else{window.addEventListener('load',function(){requestAnimationFrame(function(){requestAnimationFrame(hide);});});}})();`,
          }}
        />
        <PaceLoader />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
