/*
 * Responsive contract (admin route loading): a page-shaped placeholder that mirrors the usual
 * admin page (PageHero title + one line of context, then a panel of rows). Widths are
 * percentages capped in px so it never overflows at 390 and reads as a header at 1280.
 */
import { Card } from "@astryxdesign/core/Card";
import { Skeleton } from "@astryxdesign/core/Skeleton";

const ROWS = 6;

export default function AdminLoading() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-label="Loading page">
      <div className="flex flex-col gap-2 pb-2">
        <div className="w-3/5 max-w-[260px]">
          <Skeleton height={32} />
        </div>
        <div className="w-4/5 max-w-[420px]">
          <Skeleton height={18} index={1} />
        </div>
      </div>

      <Card>
        <div className="flex flex-col gap-5">
          {Array.from({ length: ROWS }, (_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="w-2/3 max-w-[280px]">
                  <Skeleton height={16} index={i + 2} />
                </div>
                <div className="w-1/2 max-w-[200px]">
                  <Skeleton height={14} index={i + 2} />
                </div>
              </div>
              <Skeleton width={72} height={22} radius="rounded" index={i + 2} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
