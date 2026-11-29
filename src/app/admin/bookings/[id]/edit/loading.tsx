// Responsive contract (edit booking route loading): PageHero placeholder with the Back button
// (wraps under the title on phones), then BookingForm's 640px column of sections.
import { BOOKING_FORM_SHAPE, FormSkeleton, HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function EditBookingLoading() {
  return (
    <LoadingRegion label="Loading booking form">
      <HeroSkeleton actions={1} />
      <FormSkeleton sections={BOOKING_FORM_SHAPE} />
    </LoadingRegion>
  );
}
