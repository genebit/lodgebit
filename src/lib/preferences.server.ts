import { supabaseAdmin } from "@/lib/supabase/admin";
import { resolvePreferences, type Preferences } from "@/lib/preferences";

/**
 * The signed-in admin's saved look and feel. `isSaved` is false when there is no row yet, or
 * when the read fails (e.g. the `admin_preferences` table has not been created): the app then
 * uses the defaults and keeps the device's own light/dark choice.
 */
export async function getAdminPreferences(adminId: string): Promise<{ preferences: Preferences; isSaved: boolean }> {
  const { data, error } = await supabaseAdmin
    .from("admin_preferences")
    .select("*")
    .eq("admin_id", adminId)
    .maybeSingle();

  if (error && process.env.NODE_ENV !== "production") {
    console.warn(`[preferences] ${error.message}`);
  }
  return { preferences: resolvePreferences(adminId, error ? null : data), isSaved: !error && !!data };
}
