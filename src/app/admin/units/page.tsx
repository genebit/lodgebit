// Responsive contract: header (PageHero) stacks title over the New Unit action on phones and
// shares a row from sm up. The units list below is a List of rows on phones and a Table from md.
// Server-paginated (PAGE_SIZE per page via `?page=`): the list sits in a <Suspense> keyed by page
// whose fallback is a RowsSkeleton (with the select-all checkbox column), so every page change
// shows the skeleton; selection is per page. ServerPagination sits under the list.
import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Unit } from "@/types";
import UnitsPageClient from "@/components/admin/UnitsPageClient";
import PageHero from "@/components/admin/PageHero";
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import ServerPagination from "@/components/admin/ServerPagination";
import PageOutOfRange from "@/components/admin/PageOutOfRange";
import { PAGE_SIZE, pageRange, parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Units" };

interface UnitRow extends Unit {
  residences: { name: string } | null;
}

const UNIT_COLUMNS = [2, 2, 1, 1, 1.2, 1.2];

export default async function UnitsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        heading="Residential Units"
        leadingText="Track, manage, and update all owned units and room details."
        actions={
          <Button
            href="/admin/units/new"
            variant="primary"
            label="New Unit"
            icon={<Plus className="h-4 w-4" />}
          />
        }
      />
      <Suspense key={`${page}`} fallback={<RowsSkeleton rows={8} hasCheckbox columns={UNIT_COLUMNS} />}>
        <UnitsResults page={page} />
      </Suspense>
    </div>
  );
}

async function UnitsResults({ page }: { page: number }) {
  const [from, to] = pageRange(page);
  const supabase = await createClient();
  const { data, count } = await supabase
    .from("units")
    .select("*, residences(name)", { count: "exact" })
    .order("name")
    .range(from, to);

  const units = (data ?? []) as UnitRow[];
  const total = count ?? 0;

  // Past the last page: PostgREST returns an error and no rows for an out-of-range .range().
  if (units.length === 0 && page > 1) {
    return <PageOutOfRange href="/admin/units" noun="units" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <UnitsPageClient units={units} />
      <ServerPagination page={page} pageSize={PAGE_SIZE} totalItems={total} noun="units" />
    </div>
  );
}
