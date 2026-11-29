// Responsive contract (calendar route loading): PageHero placeholder, then a panel the size of
// BookingCalendar's (600px tall on phones, viewport height from md) holding the toolbar row
// (month title + prev / Today / next), the legend row and a 7 x 5 month grid.
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function CalendarLoading() {
  return (
    <LoadingRegion label="Loading calendar" className="flex flex-col gap-3">
      <HeroSkeleton />
      <div className="flex h-[600px] flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:p-4 md:h-[calc(100vh-12rem)] md:min-h-[560px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Skeleton width={160} height={24} />
          <div className="flex gap-1">
            <Skeleton width={36} height={36} index={1} />
            <Skeleton width={64} height={36} index={1} />
            <Skeleton width={36} height={36} index={1} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[72, 80, 84, 76].map((w, i) => (
            <Skeleton key={i} width={w} height={22} radius="rounded" index={2 + i} />
          ))}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-[auto_repeat(5,minmax(0,1fr))] gap-px overflow-hidden rounded-md border border-border bg-border">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={`h-${i}`} className="flex justify-center bg-card py-2">
              <Skeleton width="50%" height={12} />
            </div>
          ))}
          {Array.from({ length: 35 }, (_, i) => (
            <div key={i} className="flex flex-col gap-1 bg-card p-1.5">
              <Skeleton width={18} height={12} index={i % 7} />
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}
