// Responsive contract (logs route loading): PageHero placeholder, then the same RowsSkeleton the
// page's keyed Suspense uses (List-like rows on phones, table-like rows from md).
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import { HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function LogsLoading() {
  return (
    <LoadingRegion label="Loading logs">
      <HeroSkeleton />
      <RowsSkeleton rows={8} columns={[1.4, 1, 1.6, 1.4]} />
    </LoadingRegion>
  );
}
