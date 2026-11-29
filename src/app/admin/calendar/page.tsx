// Responsive contract: PageHero, then the BookingCalendar panel (a snap-scrolling strip of month
// grids, focused month centered; plus a phone-only list of the focused month's bookings).
import { createClient } from "@/lib/supabase/server";
import BookingCalendar from "@/components/admin/BookingCalendar";
import type { BookingWithUnit } from "@/types";
import type { Metadata } from "next";
import PageHero from "@/components/admin/PageHero";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage() {
  const supabase = await createClient();
  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, guest_name, check_in, check_out, status, amount_paid, total_amount, unit_id, units(id, name, residence_id)")
    .neq("status", "cancelled")
    .is("deleted_at", null);

  return (
    <div className="flex flex-col gap-3">
      <PageHero
        heading="Booking Calendar"
        leadingText="A comprehensive view of all reservations across your residences."
      />
      <BookingCalendar bookings={(bookings ?? []) as BookingWithUnit[]} />
    </div>
  );
}
