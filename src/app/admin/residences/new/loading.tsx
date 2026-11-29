// Responsive contract (new residence route loading): PageHero placeholder, then ResidenceForm's
// 640px column (Details, Public page, Location with the map block, Facebook); actions full-width
// on phones.
import { FormSkeleton, HeroSkeleton, LoadingRegion, RESIDENCE_FORM_SHAPE } from "@/components/admin/PageSkeletons";

export default function NewResidenceLoading() {
  return (
    <LoadingRegion label="Loading residence form">
      <HeroSkeleton />
      <FormSkeleton sections={RESIDENCE_FORM_SHAPE} />
    </LoadingRegion>
  );
}
