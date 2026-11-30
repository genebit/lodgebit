"use client";

// Holds the signed-in admin's look and feel for the admin frame and the account page.
// - Text size and page background: data attributes on <html> (CSS in globals.css), cached in
//   localStorage so the root layout's head script applies them before the first paint.
// - Color mode: lives in the theme context (src/lib/theme.tsx, localStorage "theme"); this
//   provider seeds it from the saved row once and persists every change.
// Changes apply at once and save in the background. If a save fails the change is undone
// (color mode stays, since the device keeps it anyway) and a toast says so.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@astryxdesign/core/Toast";
import { useTheme } from "@/lib/theme";
import {
  defaultAvatar,
  PREFERENCES_STORAGE_KEY,
  type AvatarStyle,
  type ColorMode,
  type PageBackground,
  type Preferences,
  type TextSize,
} from "@/lib/preferences";

export interface PreferencesUpdate {
  /** `null` goes back to the automatic avatar. */
  avatar?: { style: AvatarStyle; seed: string } | null;
  textSize?: TextSize;
  pageBackground?: PageBackground;
  colorMode?: ColorMode;
}

interface PreferencesContextValue {
  adminId: string;
  preferences: Preferences;
  update: (change: PreferencesUpdate) => Promise<boolean>;
  isSaving: boolean;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function applyChange(prev: Preferences, change: PreferencesUpdate, adminId: string): Preferences {
  const next = { ...prev };
  if (change.avatar !== undefined) {
    const avatar = change.avatar ?? defaultAvatar(adminId);
    next.avatarStyle = avatar.style;
    next.avatarSeed = avatar.seed;
    next.avatarIsCustom = change.avatar !== null;
  }
  if (change.textSize) next.textSize = change.textSize;
  if (change.pageBackground) next.pageBackground = change.pageBackground;
  if (change.colorMode) next.colorMode = change.colorMode;
  return next;
}

export function PreferencesProvider({
  adminId,
  initial,
  isSaved,
  children,
}: {
  adminId: string;
  initial: Preferences;
  /** False when nothing is saved yet: the device's own light/dark choice is kept. */
  isSaved: boolean;
  children: React.ReactNode;
}) {
  const { preference: colorMode, setTheme } = useTheme();
  const showToast = useToast();
  const [state, setState] = useState(initial);
  const [pending, setPending] = useState(0);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  // Seed the color mode from the saved row once per admin session (page load).
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !isSaved) return;
    seeded.current = true;
    setTheme(initial.colorMode);
  }, [isSaved, initial.colorMode, setTheme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-text-size", state.textSize);
    root.setAttribute("data-page-bg", state.pageBackground);
    localStorage.setItem(
      PREFERENCES_STORAGE_KEY,
      JSON.stringify({ textSize: state.textSize, pageBackground: state.pageBackground }),
    );
  }, [state.textSize, state.pageBackground]);

  // Leaving the admin (sign out, the public site) drops the admin-only presets.
  useEffect(
    () => () => {
      document.documentElement.removeAttribute("data-text-size");
      document.documentElement.removeAttribute("data-page-bg");
    },
    [],
  );

  const update = useCallback(
    async (change: PreferencesUpdate) => {
      const before = latest.current;
      setState((prev) => applyChange(prev, change, adminId));
      if (change.colorMode) setTheme(change.colorMode);
      setPending((n) => n + 1);
      try {
        const res = await fetch("/api/account/preferences", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(change),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return true;
      } catch {
        // Undo only the fields this change touched, so a later successful change survives.
        setState((prev) => {
          const reverted = { ...prev };
          if (change.avatar !== undefined) {
            reverted.avatarStyle = before.avatarStyle;
            reverted.avatarSeed = before.avatarSeed;
            reverted.avatarIsCustom = before.avatarIsCustom;
          }
          if (change.textSize) reverted.textSize = before.textSize;
          if (change.pageBackground) reverted.pageBackground = before.pageBackground;
          return reverted;
        });
        showToast({ body: "Couldn't save your preference. Please try again.", type: "error" });
        return false;
      } finally {
        setPending((n) => n - 1);
      }
    },
    [adminId, setTheme, showToast],
  );

  const value = useMemo<PreferencesContextValue>(
    () => ({ adminId, preferences: { ...state, colorMode }, update, isSaving: pending > 0 }),
    [adminId, state, colorMode, update, pending],
  );

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences() {
  const context = useContext(PreferencesContext);
  if (!context) throw new Error("usePreferences must be used inside PreferencesProvider");
  return context;
}
