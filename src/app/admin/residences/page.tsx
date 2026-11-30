// Responsive contract: PageHero with the New Residence action (wraps under the title on
// phones). Residences are discrete items, so each is a Card in a reflowing Grid (min 280px,
// max 3 columns): one column at 390, up to three at 1280. Cover thumbnail (16:9) on top when
// the residence has one; edit IconButton, availability count, Facebook status and public link.
// Search field (ListSearch, `?q=`) under the hero: name, address or slug, every word must
// match; no matches shows NoSearchResults.
// Server-paginated (PAGE_SIZE per page via `?page=`): the grid sits in a <Suspense> keyed by
// query + page
// whose fallback is a CardGridSkeleton; ServerPagination sits under the grid.
import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import type { Residence } from "@/types";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";
import { Badge } from "@astryxdesign/core/Badge";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Building2, Plus, Pencil, MapPin, Share2, ExternalLink } from "lucide-react";
import PageHero from "@/components/admin/PageHero";
import ServerPagination from "@/components/admin/ServerPagination";
import PageOutOfRange from "@/components/admin/PageOutOfRange";
import { CardGridSkeleton } from "@/components/admin/PageSkeletons";
import { PAGE_SIZE, pageRange, parsePage } from "@/lib/pagination";
import ListSearch from "@/components/admin/ListSearch";
import NoSearchResults from "@/components/admin/NoSearchResults";
import { listHref, parseSearch, searchWords, wordFilter } from "@/lib/search";

export const metadata: Metadata = { title: "Residences" };

interface ResidenceRow extends Residence {
  units: { id: string; is_available: boolean }[];
}

export default async function ResidencesPage({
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
        heading="Manage Residences"
        leadingText="Track and manage properties owned and publish websites."
        actions={
          <Button
            href="/admin/residences/new"
            variant="primary"
            label="New Residence"
            icon={<Plus className="h-4 w-4" />}
          />
        }
      />
      <ListSearch label="Search residences" placeholder="Search by name or address" />
      <Suspense key={`${q}-${page}`} fallback={<CardGridSkeleton cards={3} />}>
        <ResidencesResults q={q} page={page} />
      </Suspense>
    </div>
  );
}

async function ResidencesResults({ q, page }: { q: string; page: number }) {
  const [from, to] = pageRange(page);
  const supabase = await createClient();
  let query = supabase
    .from("residences")
    .select("*, units(id, is_available)", { count: "exact" })
    .order("name");
  for (const word of searchWords(q)) {
    query = query.or(wordFilter(word, ["name", "address", "slug"]));
  }
  const { data, count } = await query.range(from, to);

  const residences = (data ?? []) as ResidenceRow[];
  const total = count ?? 0;

  // Past the last page: PostgREST returns an error and no rows for an out-of-range .range().
  if (residences.length === 0 && page > 1) {
    return <PageOutOfRange href={listHref("/admin/residences", { q })} noun="residences" />;
  }
  if (residences.length === 0 && q) {
    return <NoSearchResults query={q} noun="residences" clearHref="/admin/residences" />;
  }

  return residences.length === 0 ? (
    <div className="ui-fade">
    <EmptyState
      title="No residences yet"
      description="Add a residence to group its units and publish its public page."
      icon={<Building2 className="h-8 w-8" />}
      actions={
        <Button
          href="/admin/residences/new"
          variant="primary"
          label="New Residence"
          icon={<Plus className="h-4 w-4" />}
        />
      }
    />
    </div>
  ) : (
    <div className="ui-fade flex flex-col gap-4">
      <Grid columns={{ minWidth: 280, max: 3 }} gap={4}>
        {residences.map((residence) => {
          const available = residence.units.filter((u) => u.is_available).length;

          return (
            <Card key={residence.id} padding={0} className="overflow-hidden">
              {residence.cover_image_url && (
                <div className="relative aspect-video w-full bg-muted">
                  <Image
                    src={residence.cover_image_url}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, 400px"
                    className="object-cover"
                    unoptimized
                  />
                </div>
              )}
              <div className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex flex-col gap-1">
                    <Heading level={2} className="text-base">
                      {residence.name}
                    </Heading>
                    {residence.address && (
                      <div className="flex items-start gap-1.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                        <Text color="secondary">{residence.address}</Text>
                      </div>
                    )}
                  </div>
                  <IconButton
                    href={`/admin/residences/${residence.id}/edit`}
                    variant="ghost"
                    label={`Edit ${residence.name}`}
                    tooltip="Edit"
                    icon={<Pencil className="h-4 w-4" />}
                    className="-mr-2 -mt-1 shrink-0"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Text hasTabularNumbers>
                    <Text weight="semibold" hasTabularNumbers>
                      {available} / {residence.units.length}
                    </Text>{" "}
                    <Text color="secondary">units available</Text>
                  </Text>
                  {residence.facebook_page_id && (
                    <span className="inline-flex items-center gap-1.5">
                      <Share2 className="h-4 w-4 text-muted-foreground" aria-hidden />
                      <Text color="secondary">Facebook connected</Text>
                    </span>
                  )}
                </div>

                <div className="border-t border-border pt-3">
                  {residence.slug ? (
                    <Link href={`/r/${residence.slug}`} target="_blank" rel="noopener noreferrer">
                      <span className="inline-flex items-center gap-1.5">
                        <ExternalLink className="h-4 w-4" aria-hidden />
                        View public page
                      </span>
                    </Link>
                  ) : (
                    <Badge variant="warning" label="No slug: public page not active" />
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </Grid>
      <ServerPagination page={page} pageSize={PAGE_SIZE} totalItems={total} noun="residences" />
    </div>
  );
}
