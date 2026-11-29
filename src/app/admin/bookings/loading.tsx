// Responsive contract (bookings route loading): PageHero placeholder with the New Booking
// button, a status tab strip placeholder (divider underneath, tabs clipped on phones like the
// real scrolling TabList), then the same RowsSkeleton the page's keyed Suspense uses.
import { Skeleton } from "@astryxdesign/core/Skeleton";
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import { HeroSkeleton, LoadingRegion, SearchSkeleton } from "@/components/admin/PageSkeletons";

const TAB_WIDTHS = [32, 64, 76, 76, 72];

export default function BookingsLoading() {
  return (
    <LoadingRegion label="Loading bookings">
      <HeroSkeleton actions={1} />
      <SearchSkeleton />
      <div className="flex gap-6 overflow-hidden border-b border-border pb-3">
        {TAB_WIDTHS.map((w, i) => (
          <div key={i} className="shrink-0">
            <Skeleton width={w} height={18} index={i} />
          </div>
        ))}
      </div>
      <RowsSkeleton rows={8} hasCheckbox columns={[3, 1.2, 1.4, 1.4, 0.6, 1]} />
    </LoadingRegion>
  );
}
