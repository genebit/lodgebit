// Responsive contract (residences route loading): PageHero placeholder with the New Residence
// button, then the same card Grid placeholder (min 280px, max 3 columns) the page's Suspense uses.
import { CardGridSkeleton, HeroSkeleton, LoadingRegion, SearchSkeleton } from "@/components/admin/PageSkeletons";

export default function ResidencesLoading() {
  return (
    <LoadingRegion label="Loading residences">
      <HeroSkeleton actions={1} />
      <SearchSkeleton />
      <CardGridSkeleton cards={3} />
    </LoadingRegion>
  );
}
