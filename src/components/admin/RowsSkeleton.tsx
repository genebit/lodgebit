import { Card } from "@astryxdesign/core/Card";
import { Skeleton } from "@astryxdesign/core/Skeleton";

interface RowsSkeletonProps {
  /** Number of placeholder rows. */
  rows?: number;
  /** Relative column widths for the md+ table placeholder (fr units). */
  columns?: number[];
  /** Show a leading checkbox placeholder (lists with bulk selection). */
  hasCheckbox?: boolean;
}

/**
 * Loading placeholder shaped like the admin lists it stands in for:
 * phones get List-like rows (two text lines + a badge), md+ gets table-like rows.
 * Used as the fallback of keyed <Suspense> boundaries around server-paginated results.
 */
export default function RowsSkeleton({ rows = 8, columns = [3, 1.2, 1.4, 1.4, 0.6, 1], hasCheckbox = false }: RowsSkeletonProps) {
  const template = `${hasCheckbox ? "1.5rem " : ""}${columns.map((c) => `${c}fr`).join(" ")}`;
  return (
    <div aria-busy="true" aria-label="Loading" role="status">
      <div className="md:hidden">
        <Card padding={0}>
          <div className="divide-y divide-border">
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-4">
                {hasCheckbox && <Skeleton width={20} height={20} radius={1} index={i} />}
                <div className="flex-1 space-y-2">
                  <Skeleton width="55%" height={14} index={i} />
                  <Skeleton width="80%" height={12} index={i} />
                </div>
                <Skeleton width={72} height={22} radius="rounded" index={i} />
              </div>
            ))}
          </div>
        </Card>
      </div>
      <div className="hidden md:block">
        <Card padding={0}>
          <div className="divide-y divide-border">
            <div className="grid items-center gap-6 px-5 py-4" style={{ gridTemplateColumns: template }}>
              {hasCheckbox && <Skeleton width={20} height={20} radius={1} />}
              {columns.map((_, c) => (
                <Skeleton key={c} width="60%" height={12} />
              ))}
            </div>
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="grid items-center gap-6 px-5 py-5" style={{ gridTemplateColumns: template }}>
                {hasCheckbox && <Skeleton width={20} height={20} radius={1} index={i} />}
                {columns.map((_, c) => (
                  <Skeleton key={c} width={c === 0 ? "75%" : "65%"} height={14} index={i} />
                ))}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
