// Responsive contract (edit residence route loading): PageHero placeholder with the back link,
// ResidenceForm's 640px column, then the Cover image (16:9, full width on phones, 384px from sm),
// Amenities (input row + tokens) and Inclusions (input row + rows) sections.
import { Divider } from "@astryxdesign/core/Divider";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { FormSkeleton, HeroSkeleton, LoadingRegion, RESIDENCE_FORM_SHAPE } from "@/components/admin/PageSkeletons";

function SectionHeader({ index }: { index: number }) {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton width={140} height={24} index={index} />
      <Skeleton width="75%" height={16} index={index} />
    </div>
  );
}

function AddRow({ index }: { index: number }) {
  return (
    <div className="flex gap-2">
      <div className="min-w-0 flex-1">
        <Skeleton height={36} index={index} />
      </div>
      <Skeleton width={72} height={36} index={index} />
    </div>
  );
}

export default function EditResidenceLoading() {
  return (
    <LoadingRegion label="Loading residence">
      <HeroSkeleton hasBack />
      <FormSkeleton sections={RESIDENCE_FORM_SHAPE} />
      <Divider className="max-w-[640px]" />
      <div className="flex w-full max-w-[640px] flex-col gap-8">
        <div className="flex flex-col gap-4">
          <SectionHeader index={0} />
          <div className="aspect-video w-full sm:max-w-sm">
            <Skeleton index={1} />
          </div>
          <div className="w-full sm:w-[150px]">
            <Skeleton height={36} index={2} />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <SectionHeader index={3} />
          <AddRow index={4} />
          <div className="flex flex-wrap gap-2">
            {[72, 120, 64, 96].map((w, i) => (
              <Skeleton key={i} width={w} height={32} radius="rounded" index={5 + i} />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <SectionHeader index={6} />
          <AddRow index={7} />
          <div className="flex flex-col gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} width={`${70 - i * 12}%`} height={16} index={8 + i} />
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}
