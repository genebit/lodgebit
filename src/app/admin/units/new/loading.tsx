// Responsive contract (new unit route loading): PageHero placeholder, then UnitForm's 640px
// column (Details, Pricing & capacity); pairs from sm, actions full-width on phones.
import { FormSkeleton, HeroSkeleton, LoadingRegion, UNIT_FORM_SHAPE } from "@/components/admin/PageSkeletons";

export default function NewUnitLoading() {
  return (
    <LoadingRegion label="Loading unit form">
      <HeroSkeleton />
      <FormSkeleton sections={UNIT_FORM_SHAPE} />
    </LoadingRegion>
  );
}
