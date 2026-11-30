import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { patchToColumns, preferencesPatchSchema, resolvePreferences } from "@/lib/preferences";

/** Saves part of the signed-in admin's look and feel and returns the resolved preferences. */
export async function PATCH(req: NextRequest) {
  const session = await auth();
  const adminId = session?.user?.id;
  if (!session || !adminId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = preferencesPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Upsert writes only the columns in the payload; a first save fills the rest from defaults.
  const { data, error } = await supabaseAdmin
    .from("admin_preferences")
    .upsert({ admin_id: adminId, ...patchToColumns(parsed.data) }, { onConflict: "admin_id" })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(resolvePreferences(adminId, data));
}
