// Responsive contract (scan contracts route loading): PageHero placeholder, then the 640px
// column with the Step 1 Card: step heading + one line, the capture zone (min 224px tall)
// and the full-width (phones) Scan button.
import { Card } from "@astryxdesign/core/Card";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

export default function OcrLoading() {
  return (
    <LoadingRegion label="Loading scanner">
      <HeroSkeleton />
      <div className="flex w-full max-w-[640px] flex-col gap-4">
        <Card>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Skeleton width="45%" height={22} />
              <Skeleton width="90%" height={16} />
            </div>
            <Skeleton height={224} index={1} />
            <div className="w-full sm:w-[160px]">
              <Skeleton height={36} index={2} />
            </div>
          </div>
        </Card>
      </div>
    </LoadingRegion>
  );
}
