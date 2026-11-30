// Per-admin look and feel (the account page). Isomorphic: the API route validates with the
// schema, the admin layout resolves the stored row, and the client applies the presets.
// Keep every key list in sync with the CHECK constraints on `admin_preferences`
// (src/database/migration.sql).
import { z } from "zod";
import type { AdminPreferencesRow } from "@/types";

export const AVATAR_STYLES = ["waves", "blobs", "moods"] as const;
export type AvatarStyle = (typeof AVATAR_STYLES)[number];

export const AVATAR_STYLE_LABELS: Record<AvatarStyle, string> = {
  waves: "Waves",
  blobs: "Blobs",
  moods: "Moods",
};

export const COLOR_MODES = ["light", "dark", "system"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];

export const COLOR_MODE_PRESETS: { key: ColorMode; label: string; description: string }[] = [
  { key: "light", label: "Light", description: "Wild Sand frame, white pages" },
  { key: "dark", label: "Dark", description: "Mirage frame, easy on the eyes at night" },
  { key: "system", label: "System", description: "Follows your device setting" },
];

export const TEXT_SIZES = ["small", "default", "large", "xlarge"] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

/**
 * Multiplier for every Astryx type role (`--_dynamic-type-*`, see globals.css). The theme's
 * own size is "Default" (1).
 */
export const TEXT_SIZE_PRESETS: { key: TextSize; label: string; scale: number }[] = [
  { key: "small", label: "Small", scale: 0.9 },
  { key: "default", label: "Default", scale: 1 },
  { key: "large", label: "Large", scale: 1.125 },
  { key: "xlarge", label: "Extra large", scale: 1.25 },
];

export const PAGE_BACKGROUNDS = ["default", "sand", "sage", "dusk", "blush", "slate"] as const;
export type PageBackground = (typeof PAGE_BACKGROUNDS)[number];

/**
 * Admin frame colors (the area around the content panel). Each preset has a light and a
 * dark shade; both are low-chroma so the Deep Sea Green accent and the text keep contrast.
 * The CSS lives in globals.css (`html[data-page-bg]`); these values drive the swatches.
 */
export const PAGE_BACKGROUND_PRESETS: { key: PageBackground; label: string; light: string; dark: string }[] = [
  { key: "default", label: "Wild Sand", light: "#E4EDF0", dark: "#0F191E" },
  { key: "sand", label: "Dune", light: "#F0EBE3", dark: "#1A1713" },
  { key: "sage", label: "Sage", light: "#E3ECE4", dark: "#111A14" },
  { key: "dusk", label: "Dusk", light: "#E7E5F0", dark: "#15141D" },
  { key: "blush", label: "Blush", light: "#F2E6E5", dark: "#1C1415" },
  { key: "slate", label: "Slate", light: "#E8E9EB", dark: "#131518" },
];

export interface Preferences {
  avatarStyle: AvatarStyle;
  avatarSeed: string;
  /** False while the avatar is still the automatic one derived from the admin id. */
  avatarIsCustom: boolean;
  textSize: TextSize;
  pageBackground: PageBackground;
  colorMode: ColorMode;
}

/** Body of `PATCH /api/account/preferences`: any subset; `avatar: null` resets to automatic. */
export const preferencesPatchSchema = z
  .object({
    avatar: z
      .object({
        style: z.enum(AVATAR_STYLES),
        seed: z.string().trim().min(1).max(64),
      })
      .nullable(),
    textSize: z.enum(TEXT_SIZES),
    pageBackground: z.enum(PAGE_BACKGROUNDS),
    colorMode: z.enum(COLOR_MODES),
  })
  .partial();
export type PreferencesPatch = z.infer<typeof preferencesPatchSchema>;

/** Stable 32-bit FNV-1a hash, so the automatic avatar style is the same on server and client. */
function hash(value: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The automatic avatar: a style picked from the admin id, seeded by the id. */
export function defaultAvatar(adminId: string): { style: AvatarStyle; seed: string } {
  return { style: AVATAR_STYLES[hash(adminId) % AVATAR_STYLES.length], seed: adminId };
}

export function defaultPreferences(adminId: string): Preferences {
  const avatar = defaultAvatar(adminId);
  return {
    avatarStyle: avatar.style,
    avatarSeed: avatar.seed,
    avatarIsCustom: false,
    textSize: "default",
    pageBackground: "default",
    colorMode: "dark",
  };
}

function pick<T extends string>(list: readonly T[], value: string | null | undefined, fallback: T): T {
  return list.includes(value as T) ? (value as T) : fallback;
}

/** Stored row (or none) to the preferences the app applies. Unknown values fall back. */
export function resolvePreferences(adminId: string, row: AdminPreferencesRow | null): Preferences {
  const defaults = defaultPreferences(adminId);
  if (!row) return defaults;
  const avatarIsCustom = !!row.avatar_style && !!row.avatar_seed;
  return {
    avatarStyle: avatarIsCustom ? pick(AVATAR_STYLES, row.avatar_style, defaults.avatarStyle) : defaults.avatarStyle,
    avatarSeed: avatarIsCustom ? row.avatar_seed! : defaults.avatarSeed,
    avatarIsCustom,
    textSize: pick(TEXT_SIZES, row.text_size, defaults.textSize),
    pageBackground: pick(PAGE_BACKGROUNDS, row.page_background, defaults.pageBackground),
    colorMode: pick(COLOR_MODES, row.color_mode, defaults.colorMode),
  };
}

/** Patch to the `admin_preferences` columns it changes. */
export function patchToColumns(patch: PreferencesPatch) {
  const columns: Partial<Omit<AdminPreferencesRow, "admin_id" | "updated_at">> = {};
  if (patch.avatar !== undefined) {
    columns.avatar_style = patch.avatar?.style ?? null;
    columns.avatar_seed = patch.avatar?.seed ?? null;
  }
  if (patch.textSize) columns.text_size = patch.textSize;
  if (patch.pageBackground) columns.page_background = patch.pageBackground;
  if (patch.colorMode) columns.color_mode = patch.colorMode;
  return columns;
}

/**
 * localStorage key the root layout's head script reads before first paint, so the text size
 * and frame color are right on load (the database stays the source of truth).
 */
export const PREFERENCES_STORAGE_KEY = "lodgebit-prefs";
