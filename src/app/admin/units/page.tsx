// Responsive contract: header (PageHero) stacks title over the New Unit action on phones and
// shares a row from sm up. Units are Cards in a reflowing Grid (min 280px, max 3 columns), like
// the residences page: one column at 390, up to three at 1280 (see UnitsPageClient, UnitCard).
// Search field (ListSearch, `?q=`) under the hero: unit name, type, floor or residence name,
// every word must match; no matches shows NoSearchResults.
// Server-paginated (PAGE_SIZE per page via `?page=`): the grid sits in a <Suspense> keyed by
// query + page
// whose fallback is a CardGridSkeleton, so every page change shows the skeleton; selection is
// per page. ServerPagination sits under the grid.
import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import UnitsPageClient from "@/components/admin/UnitsPageClient";
import type { UnitCardData } from "@/components/admin/UnitCard";
import PageHero from "@/components/admin/PageHero";
import { CardGridSkeleton } from "@/components/admin/PageSkeletons";
import ServerPagination from "@/components/admin/ServerPagination";
import PageOutOfRange from "@/components/admin/PageOutOfRange";
import { PAGE_SIZE, pageRange, parsePage } from "@/lib/pagination";
import ListSearch from "@/components/admin/ListSearch";
import NoSearchResults from "@/components/admin/NoSearchResults";
import { ids, listHref, parseSearch, searchWords, wordFilter } from "@/lib/search";

export const metadata: Metadata = { title: "Units" };

export default async function UnitsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const q = parseSearch(sp.q);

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
      <ListSearch label="Search units" placeholder="Search by name, type, floor or residence" />
      <Suspense key={`${q}-${page}`} fallback={<CardGridSkeleton cards={6} />}>
        <UnitsResults q={q} page={page} />
      </Suspense>
    </div>
  );
}

async function UnitsResults({ q, page }: { q: string; page: number }) {
  const [from, to] = pageRange(page);
  const supabase = await createClient();
  let query = supabase
    .from("units")
    .select("*, residences(name), unit_images(image_url, is_cover, sort_order)", { count: "exact" })
    .order("name");
  for (const word of searchWords(q)) {
    const { data: residences } = await supabase.from("residences").select("id").ilike("name", `%${word}%`);
    query = query.or(
      wordFilter(word, ["name", "unit_type", "floor_location"], [{ idColumn: "residence_id", ids: ids(residences) }]),
    );
  }
  const { data, count } = await query.range(from, to);

  const units = (data ?? []) as UnitCardData[];
  const total = count ?? 0;

  // Past the last page: PostgREST returns an error and no rows for an out-of-range .range().
  if (units.length === 0 && page > 1) {
    return <PageOutOfRange href={listHref("/admin/units", { q })} noun="units" />;
  }
  if (units.length === 0 && q) {
    return <NoSearchResults query={q} noun="units" clearHref="/admin/units" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <UnitsPageClient units={units} />
      <ServerPagination page={page} pageSize={PAGE_SIZE} totalItems={total} noun="units" />
    </div>
  );
}
