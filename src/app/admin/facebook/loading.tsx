// Responsive contract (Facebook posts route loading): PageHero placeholder, then the same
// RowsSkeleton the page's keyed Suspense uses (List-like rows on phones, table-like from md).
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import { HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function FacebookLoading() {
  return (
    <LoadingRegion label="Loading Facebook posts">
      <HeroSkeleton />
      <RowsSkeleton rows={8} columns={[1.4, 1, 1, 1.3, 1.2, 2]} />
    </LoadingRegion>
  );
}
