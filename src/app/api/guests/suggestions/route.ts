import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { queryWords, toGuestSuggestions, type GuestBookingRow } from "@/lib/guest-suggestions";

const querySchema = z.object({
  q: z.string().trim().min(2).max(80),
});

/** How many recent matching bookings to merge into suggestions. */
const ROW_SCAN_LIMIT = 200;

/** Escapes LIKE wildcards so a typed % or _ matches literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * GET /api/guests/suggestions?q=<name>
 * Past guests whose name contains every word of `q` (any order), from non-deleted bookings.
 * Returns { guests: GuestSuggestion[] }, at most GUEST_SUGGESTION_LIMIT.
 */
export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = querySchema.safeParse({ q: req.nextUrl.searchParams.get("q") ?? "" });
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  let query = supabaseAdmin
    .from("bookings")
    .select("guest_name, guest_contact, pax, check_in")
    .is("deleted_at", null)
    .order("check_in", { ascending: false })
    .limit(ROW_SCAN_LIMIT);
  for (const word of queryWords(parsed.data.q)) {
    query = query.ilike("guest_name", `%${escapeLike(word)}%`);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ guests: toGuestSuggestions((data ?? []) as GuestBookingRow[], parsed.data.q) });
}
