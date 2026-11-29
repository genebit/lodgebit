// Responsive contract (booking detail route loading): one column capped at 768px like the page.
// PageHero placeholder with the back link and Edit, the record Card (metadata pairs one column on phones,
// two from md), then the Guest IDs and Facebook panel Cards.
import { Card } from "@astryxdesign/core/Card";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { FieldSkeleton, HeroSkeleton, LoadingRegion } from "@/components/admin/PageSkeletons";

function PanelHeader({ index }: { index: number }) {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton width="35%" height={24} index={index} />
      <Skeleton width="70%" height={16} index={index} />
    </div>
  );
}

export default function BookingDetailLoading() {
  return (
    <LoadingRegion label="Loading booking" className="flex max-w-3xl flex-col gap-6">
      <HeroSkeleton hasBack actions={1} />

      <Card>
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton width="30%" height={14} index={i} />
              <Skeleton width={i < 2 ? 88 : "55%"} height={i < 2 ? 22 : 18} radius={i < 2 ? "rounded" : 3} index={i} />
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="flex flex-col gap-4">
          <PanelHeader index={1} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldSkeleton index={2} />
            <FieldSkeleton index={2} />
          </div>
          <Skeleton width={140} height={36} index={3} />
        </div>
      </Card>

      <Card>
        <div className="flex flex-col gap-4">
          <PanelHeader index={4} />
          <Skeleton height={140} index={5} />
          <Skeleton width={160} height={36} index={6} />
        </div>
      </Card>
    </LoadingRegion>
  );
}
