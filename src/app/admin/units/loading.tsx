// Responsive contract (units route loading): PageHero placeholder (title over the New Unit
// button on phones, one row from sm) and the same CardGridSkeleton the page's keyed Suspense
// uses, so the switch from route loading to result loading does not move anything.
import { CardGridSkeleton, HeroSkeleton, LoadingRegion, SearchSkeleton } from "@/components/admin/PageSkeletons";

export default function UnitsLoading() {
  return (
    <LoadingRegion label="Loading units">
      <HeroSkeleton actions={1} />
      <SearchSkeleton />
      <CardGridSkeleton cards={6} />
    </LoadingRegion>
  );
}
