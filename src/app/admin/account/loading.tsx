// Responsive contract (account route loading): PageHero placeholder, then the 640px column of
// AccountSettings: profile header, style switch and avatar grid, then the three tile groups.
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

function SectionTitle({ index }: { index: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="w-2/5 max-w-[180px]">
        <Skeleton height={24} index={index} />
      </div>
      <Skeleton width="70%" height={14} index={index} />
    </div>
  );
}

export default function AccountLoading() {
  return (
    <LoadingRegion label="Loading account settings">
      <HeroSkeleton />
      <div className="flex w-full max-w-[640px] flex-col gap-10">
        <div className="flex flex-col gap-4">
          <SectionTitle index={0} />
          <Skeleton height={106} index={1} />
          <Skeleton height={36} index={2} />
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-6">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="aspect-square">
                <Skeleton height="100%" index={3 + (i % 4)} />
              </div>
            ))}
          </div>
        </div>
        {[3, 4, 6].map((tiles, section) => (
          <div key={section} className="flex flex-col gap-4">
            <SectionTitle index={section + 4} />
            <div className={tiles === 3 ? "grid grid-cols-3 gap-3" : tiles === 4 ? "grid grid-cols-2 gap-3 sm:grid-cols-4" : "grid grid-cols-3 gap-3 sm:grid-cols-6"}>
              {Array.from({ length: tiles }, (_, i) => (
                <Skeleton key={i} height={tiles === 3 ? 140 : 96} index={section + 4 + i} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
