// Responsive contract (new booking route loading): PageHero placeholder, then BookingForm's
// 640px column: the three-step Stepper, then step 1 (contract scan zone, Guest): fields
// stack on phones and pair from sm; actions are full-width on phones.
import { BOOKING_FORM_SHAPE, BOOKING_FORM_STEPS, FormSkeleton, HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function NewBookingLoading() {
  return (
    <LoadingRegion label="Loading booking form">
      <HeroSkeleton />
      <FormSkeleton sections={BOOKING_FORM_SHAPE} steps={BOOKING_FORM_STEPS} />
    </LoadingRegion>
  );
}
