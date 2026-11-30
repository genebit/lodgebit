/*
 * Responsive contract (Facebook posts):
 * - Phones (<md): one column of List rows inside a Card (`md:hidden`). Label = guest name, the
 *   whole row links to the booking; description = timestamp · admin, then a one-line message
 *   preview; endContent = post status badge.
 * - md+: the same rows as a Table (`hidden md:block`), tabular timestamps, message truncated.
 * - No posts: EmptyState with a link to bookings (posts are made from a booking). No search
 *   matches: NoSearchResults.
 * - Search field (ListSearch, `?q=`) under the hero: guest name, message, post type or status,
 *   every word must match.
 * - Server-paginated (PAGE_SIZE per page via `?page=`): results sit in a <Suspense> keyed by
 *   query + page
 *   whose fallback is a RowsSkeleton, so every page change shows the skeleton; ServerPagination
 *   (summary + compact pager on phones, numbered pages from sm) sits under the rows.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@astryxdesign/core/Table";
import { List, ListItem } from "@astryxdesign/core/List";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { format } from "date-fns";
import type { FbPost } from "@/types";
import PageHero from "@/components/admin/PageHero";
import { StatusBadge } from "@/components/admin/StatusBadge";
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import ServerPagination from "@/components/admin/ServerPagination";
import PageOutOfRange from "@/components/admin/PageOutOfRange";
import ListSearch from "@/components/admin/ListSearch";
import NoSearchResults from "@/components/admin/NoSearchResults";
import { ids, listHref, parseSearch, searchWords, wordFilter } from "@/lib/search";
import { PAGE_SIZE, pageRange, parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Facebook Posts" };

interface FbPostRow extends FbPost {
  bookings: { guest_name: string } | null;
  admins: { full_name: string } | null;
}

const UNKNOWN = "Unknown";

const POST_COLUMNS = [1.4, 1, 1, 1.3, 1.2, 2];

export default async function FacebookPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const q = parseSearch(sp.q);

  return (
    <div className="flex flex-col gap-6">
      <PageHero heading="Facebook Posts" leadingText="Track and view all Facebook posts to business page." />
      <ListSearch label="Search Facebook posts" placeholder="Search by guest, message or status" />
      <Suspense key={`${q}-${page}`} fallback={<RowsSkeleton rows={8} columns={POST_COLUMNS} />}>
        <PostsResults q={q} page={page} />
      </Suspense>
    </div>
  );
}

async function PostsResults({ q, page }: { q: string; page: number }) {
  const [from, to] = pageRange(page);
  const supabase = await createClient();
  let query = supabase
    .from("fb_posts")
    .select("*, bookings(guest_name), admins(full_name)", { count: "exact" })
    .order("posted_at", { ascending: false });
  for (const word of searchWords(q)) {
    const { data: bookings } = await supabase.from("bookings").select("id").ilike("guest_name", `%${word}%`);
    query = query.or(
      wordFilter(word, ["message", "post_type", "status"], [{ idColumn: "booking_id", ids: ids(bookings) }]),
    );
  }
  const { data, count } = await query.range(from, to);

  const posts = (data ?? []) as FbPostRow[];
  const total = count ?? 0;

  // Past the last page: PostgREST returns an error and no rows for an out-of-range .range().
  if (posts.length === 0 && page > 1) {
    return <PageOutOfRange href={listHref("/admin/facebook", { q })} noun="posts" />;
  }
  if (posts.length === 0 && q) {
    return <NoSearchResults query={q} noun="posts" clearHref="/admin/facebook" />;
  }

  const rows = posts.map((post) => ({
    id: post.id,
    href: `/admin/bookings/${post.booking_id}`,
    guest: post.bookings?.guest_name ?? "Unknown guest",
    time: post.posted_at ? format(new Date(post.posted_at), "MMM d, yyyy HH:mm") : "Not posted",
    admin: post.admins?.full_name ?? UNKNOWN,
    type: post.post_type.replace(/_/g, " "),
    status: post.status,
    message: post.message,
  }));

  return rows.length === 0 ? (
    <Card className="ui-fade">
      <EmptyState
        title="No Facebook posts yet"
        description="Post a booking to your business page from its booking details."
        actions={<Button label="View bookings" variant="secondary" href="/admin/bookings" />}
      />
    </Card>
  ) : (
    <div className="ui-fade flex flex-col gap-4">
      <div className="md:hidden">
        <Card padding={0}>
          <List hasDividers>
            {rows.map((row) => (
              <ListItem
                key={row.id}
                href={row.href}
                label={row.guest}
                align="first-line"
                description={
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <Text type="supporting" color="secondary" hasTabularNumbers>
                      {row.time} · {row.admin}
                    </Text>
                    <Text type="supporting" color="secondary" maxLines={1} hasTruncateTooltip={false}>
                      {row.message}
                    </Text>
                  </span>
                }
                endContent={<StatusBadge kind="post" value={row.status} />}
              />
            ))}
          </List>
        </Card>
      </div>

      <div className="hidden md:block">
        <Card padding={0}>
          <Table hasHover>
            <TableHeader>
              <TableRow isHeaderRow>
                <TableHeaderCell>Posted At</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell>Booking</TableHeaderCell>
                <TableHeaderCell>Admin</TableHeaderCell>
                <TableHeaderCell>Message</TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap">
                    <Text color="secondary" hasTabularNumbers>
                      {row.time}
                    </Text>
                  </TableCell>
                  <TableCell>
                    <StatusBadge kind="post" value={row.status} />
                  </TableCell>
                  <TableCell className="capitalize whitespace-nowrap">{row.type}</TableCell>
                  <TableCell>
                    <Link href={row.href}>{row.guest}</Link>
                  </TableCell>
                  <TableCell>
                    <Text color={row.admin === UNKNOWN ? "secondary" : undefined}>{row.admin}</Text>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <Text color="secondary" maxLines={1}>
                      {row.message}
                    </Text>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
      <ServerPagination page={page} pageSize={PAGE_SIZE} totalItems={total} noun="posts" />
    </div>
  );
}
