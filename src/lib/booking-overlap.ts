import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Server only (uses the service-role client). Double-booking guard for the booking API
 * routes: finds another live booking (not deleted, not cancelled) of the same unit whose
 * nights overlap check-in..check-out. Back-to-back stays do not overlap (check-out day = next
 * check-in day).
 */
export async function findOverlappingBooking({
  unitId,
  checkIn,
  checkOut,
  excludeId,
}: {
  unitId: string;
  checkIn: string;
  checkOut: string;
  excludeId?: string;
}): Promise<{ data: { id: string; guest_name: string; check_in: string; check_out: string } | null; error: string | null }> {
  let query = supabaseAdmin
    .from("bookings")
    .select("id, guest_name, check_in, check_out")
    .eq("unit_id", unitId)
    .is("deleted_at", null)
    .neq("status", "cancelled")
    .lt("check_in", checkOut.slice(0, 10))
    .gt("check_out", checkIn.slice(0, 10))
    .limit(1);
  if (excludeId) query = query.neq("id", excludeId);
  const { data, error } = await query;
  if (error) return { data: null, error: error.message };
  const rows = (data ?? []) as { id: string; guest_name: string; check_in: string; check_out: string }[];
  return { data: rows[0] ?? null, error: null };
}

/** The 409 body for an overlap. */
export function overlapError(other: { guest_name: string; check_in: string; check_out: string }) {
  return {
    error: `This unit is already booked by ${other.guest_name} from ${other.check_in.slice(0, 10)} to ${other.check_out.slice(0, 10)}.`,
  };
}
