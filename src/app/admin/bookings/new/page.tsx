// Responsive contract: PageHero, then the BookingForm 640px column (see BookingForm).
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import BookingForm from "@/components/admin/BookingForm";
import PageHero from "@/components/admin/PageHero";

export const metadata: Metadata = { title: "New Booking" };

export default async function NewBookingPage() {
  const supabase = await createClient();
  const { data: units } = await supabase
    .from("units")
    .select("id, name, residence_id, price_per_night")
    .eq("is_available", true)
    .order("name");

  return (
    <div className="flex flex-col gap-6">
      <PageHero heading="New booking" leadingText="Record a stay by hand, or scan the contract to fill it in." />
      <BookingForm units={units ?? []} />
    </div>
  );
}
