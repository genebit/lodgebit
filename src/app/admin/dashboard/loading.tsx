// Responsive contract (dashboard route loading): mirrors DashboardClient at each width.
// Phones: header, the period control with the share and hide-amounts buttons at the end of its row, KPI tiles stacked, chart card, the
// booked-dates card, Recent Bookings rows. md+: KPI Grid reflows to 3 columns. lg+: chart and
// booked-dates card share a row (calendar card fixed at 18rem).
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import { HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function DashboardLoading() {
  return (
    <LoadingRegion label="Loading dashboard" className="flex flex-col gap-3">
      <HeroSkeleton />
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1 sm:max-w-sm sm:flex-none sm:basis-96">
            <Skeleton height={32} />
          </div>
          <div className="flex shrink-0 gap-2 sm:ml-auto">
            <Skeleton width={36} height={36} />
            <Skeleton width={36} height={36} index={1} />
          </div>
        </div>

        <Grid columns={{ minWidth: 220, max: 3 }} gap={3}>
          {Array.from({ length: 3 }, (_, i) => (
            <Card key={i}>
              <div className="flex flex-col gap-3">
                <Skeleton width="55%" height={14} index={i} />
                <Skeleton width="45%" height={30} index={i} />
                <Skeleton width="70%" height={14} index={i} />
              </div>
            </Card>
          ))}
        </Grid>

        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="min-w-0 flex-1">
            <Card height="100%">
              <div className="flex flex-col gap-4">
                <Skeleton width="50%" height={20} index={3} />
                <div className="h-[180px] md:h-[260px]">
                  <Skeleton index={3} />
                </div>
              </div>
            </Card>
          </div>
          <div className="w-full shrink-0 lg:w-72">
            <Card padding={3} height="100%">
              <div className="flex flex-col gap-3">
                <Skeleton width="65%" height={14} index={4} />
                <div className="mx-auto aspect-square w-full max-w-xs">
                  <Skeleton index={4} />
                </div>
              </div>
            </Card>
          </div>
        </div>

        <RowsSkeleton rows={5} columns={[2, 1.4, 1.6, 1, 1]} />
      </div>
    </LoadingRegion>
  );
}
