// Responsive contract (edit unit route loading): PageHero placeholder with the back link, UnitForm's 640px
// column, then the Photos section: heading, upload button (full width on phones) and the
// thumbnail Grid (min 140px tiles, two per row at 390).
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { FormSkeleton, HeroSkeleton, LoadingRegion, UNIT_FORM_SHAPE } from "@/components/admin/PageSkeletons";

export default function EditUnitLoading() {
  return (
    <LoadingRegion label="Loading unit">
      <HeroSkeleton hasBack />
      <FormSkeleton sections={UNIT_FORM_SHAPE} />
      <Divider className="max-w-[640px]" />
      <div className="flex w-full max-w-[640px] flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton width={110} height={24} />
          <Skeleton width="80%" height={16} />
        </div>
        <div className="w-full sm:w-[160px]">
          <Skeleton height={36} index={1} />
        </div>
        <Grid columns={{ minWidth: 140 }} gap={3}>
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="aspect-square">
              <Skeleton index={2 + i} />
            </div>
          ))}
        </Grid>
      </div>
    </LoadingRegion>
  );
}
