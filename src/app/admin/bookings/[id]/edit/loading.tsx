// Responsive contract (edit booking route loading): PageHero placeholder with the back link
// above the title, then BookingForm's 640px column: the
// three-step Stepper, then step 1 (contract scan zone, Guest).
import { BOOKING_FORM_SHAPE, BOOKING_FORM_STEPS, FormSkeleton, HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function EditBookingLoading() {
  return (
    <LoadingRegion label="Loading booking form">
      <HeroSkeleton hasBack />
      <FormSkeleton sections={BOOKING_FORM_SHAPE} steps={BOOKING_FORM_STEPS} />
    </LoadingRegion>
  );
}
