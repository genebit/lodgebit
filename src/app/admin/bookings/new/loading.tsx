// Responsive contract (new booking route loading): PageHero placeholder, then BookingForm's
// 640px column of sections (contract scan zone, Guest, Stay, Payment & status, Notes): fields
// stack on phones and pair from sm; actions are full-width on phones.
import { BOOKING_FORM_SHAPE, FormSkeleton, HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function NewBookingLoading() {
  return (
    <LoadingRegion label="Loading booking form">
      <HeroSkeleton />
      <FormSkeleton sections={BOOKING_FORM_SHAPE} />
    </LoadingRegion>
  );
}
