// Responsive contract (units route loading): PageHero placeholder (title over the New Unit
// button on phones, one row from sm) and the same RowsSkeleton the page's keyed Suspense uses,
// so the switch from route loading to result loading does not move anything.
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import { HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function UnitsLoading() {
  return (
    <LoadingRegion label="Loading units">
      <HeroSkeleton actions={1} />
      <RowsSkeleton rows={8} hasCheckbox columns={[2, 2, 1, 1, 1.2, 1.2]} />
    </LoadingRegion>
  );
}
