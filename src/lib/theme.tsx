"use client";

import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { usePathname } from "next/navigation";
import { saveThemeCookie, type ResolvedTheme } from "@/lib/theme-cookie";

type Theme = "light" | "dark";
/** What the admin chose; "system" follows `prefers-color-scheme`. */
export type ThemePreference = Theme | "system";

interface ThemeContextValue {
  /** The mode actually shown (system resolved). */
  resolvedTheme: Theme;
  /** Same as resolvedTheme; kept for existing callers. */
  theme: Theme;
  preference: ThemePreference;
  /** Sets the preference (light, dark or system) with the cross-fade. */
  setTheme: (t: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  resolvedTheme: "dark",
  theme: "dark",
  preference: "dark",
  setTheme: () => {},
});

const SYSTEM_DARK = "(prefers-color-scheme: dark)";

function isPreference(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}

function resolve(preference: ThemePreference, systemIsDark: boolean): Theme {
  if (preference === "system") return systemIsDark ? "dark" : "light";
  return preference;
}

// The stored preference and the system mode are external stores: read with
// useSyncExternalStore, so hydration uses the server snapshot (the mode from the lb-theme
// cookie, src/lib/theme-cookie.ts) and the client then re-renders with the real values, with
// no setState inside an effect. The cookie keeps the server render and the client in the same
// mode, so nothing flips after the preloader fades.
const STORAGE_KEY = "theme";
const storeListeners = new Set<() => void>();

function subscribeStored(onChange: () => void) {
  storeListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    storeListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readStored(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY);
  return isPreference(stored) ? stored : "dark";
}

function writeStored(next: ThemePreference) {
  localStorage.setItem(STORAGE_KEY, next);
  storeListeners.forEach((listener) => listener());
}

function subscribeSystem(onChange: () => void) {
  const media = window.matchMedia(SYSTEM_DARK);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

const noopSubscribe = () => () => {};

/** Routes that are always light, whatever the saved preference (the preference is kept). */
const ALWAYS_LIGHT = ["/admin/login"];

export function ThemeContextProvider({
  serverTheme,
  children,
}: {
  /** The resolved mode the server renders (the lb-theme cookie, read by the root layout). */
  serverTheme: ResolvedTheme;
  children: React.ReactNode;
}) {
  const preference = useSyncExternalStore(subscribeStored, readStored, () => serverTheme);
  const systemIsDark = useSyncExternalStore(
    subscribeSystem,
    () => window.matchMedia(SYSTEM_DARK).matches,
    () => false,
  );
  // False during hydration: the head script already set the right class, and the server
  // snapshot must not overwrite it on the first commit.
  const isReady = useSyncExternalStore(noopSubscribe, () => true, () => false);
  // usePathname also works during SSR, so the server renders these routes light too.
  const pathname = usePathname();
  const forcedLight = ALWAYS_LIGHT.some((p) => pathname?.startsWith(p));
  const chosenTheme = resolve(preference, systemIsDark);
  const theme = forcedLight ? "light" : chosenTheme;

  // Layout effect, so the class lands inside flushSync (and so inside the view transition).
  // data-theme is kept in step because the root layout's head script sets it before paint.
  useLayoutEffect(() => {
    if (!isReady) return;
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme, isReady]);

  // Mirror the chosen mode (not the login page's forced light) for the next server render.
  useLayoutEffect(() => {
    if (isReady) saveThemeCookie(chosenTheme);
  }, [chosenTheme, isReady]);

  function applyPreference(next: ThemePreference) {
    writeStored(next);
  }

  /** Switches the mode with a short cross-fade (View Transitions) instead of a hard snap. */
  function setTheme(next: ThemePreference) {
    const doc = document as Document & { startViewTransition?: (update: () => void) => unknown };
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const modeChanges = resolve(next, systemIsDark) !== theme;
    if (!modeChanges || typeof doc.startViewTransition !== "function" || reduceMotion) {
      applyPreference(next);
      return;
    }
    doc.startViewTransition(() => flushSync(() => applyPreference(next)));
  }

  return (
    <ThemeContext.Provider value={{ resolvedTheme: theme, theme, preference, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
