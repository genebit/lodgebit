// The light/dark mode the browser last showed, mirrored into a cookie so the server renders
// the same mode (the Astryx <Theme mode> in src/providers.tsx). Without it the server could
// only guess, and a light-mode admin saw the server's dark render for a moment after the
// preloader faded. localStorage "theme" (src/lib/theme.tsx) stays the source of the choice;
// this holds the *resolved* mode, so "system" renders right too (as of the last visit).
// Plain module (no "use client"), so the root layout can read it on the server.

export type ResolvedTheme = "light" | "dark";

export const THEME_COOKIE = "lb-theme";

/** The mode the server renders when the cookie is missing: the app's default. */
export const DEFAULT_THEME: ResolvedTheme = "dark";

export function parseThemeCookie(value: string | undefined): ResolvedTheme {
  return value === "light" || value === "dark" ? value : DEFAULT_THEME;
}

/** Client: remember the mode now on screen for the next server render. */
export function saveThemeCookie(theme: ResolvedTheme) {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
}
