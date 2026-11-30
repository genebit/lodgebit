/*
 * Responsive contract (booking logs):
 * - Phones (<md): one column of List rows inside a Card (`md:hidden`). Label = guest name, the
 *   whole row links to the booking; description = timestamp · admin; endContent = action badge.
 * - md+: the same rows as a Table (`hidden md:block`) with tabular timestamps.
 * - No logs: EmptyState with a link to bookings. No search matches: NoSearchResults.
 * - Search field (ListSearch, `?q=`) under the hero: guest name, action or admin name, every
 *   word must match.
 * - Server-paginated (PAGE_SIZE per page via `?page=`): results sit in a <Suspense> keyed by
 *   query + page
 *   whose fallback is a RowsSkeleton, so every page change shows the skeleton; ServerPagination
 *   (summary + compact pager on phones, numbered pages from sm) sits under the rows.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from "@astryxdesign/core/Table";
import { List, ListItem } from "@astryxdesign/core/List";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@astryxdesign/core/Link";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { format } from "date-fns";
import type { BookingLog } from "@/types";
import PageHero from "@/components/admin/PageHero";
import { StatusBadge } from "@/components/admin/StatusBadge";
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import ServerPagination from "@/components/admin/ServerPagination";
import PageOutOfRange from "@/components/admin/PageOutOfRange";
import ListSearch from "@/components/admin/ListSearch";
import NoSearchResults from "@/components/admin/NoSearchResults";
import { ids, listHref, parseSearch, searchWords, wordFilter } from "@/lib/search";
import { PAGE_SIZE, pageRange, parsePage } from "@/lib/pagination";

export const metadata: Metadata = { title: "Logs" };

interface BookingLogRow extends BookingLog {
  bookings: { guest_name: string } | null;
  admins: { full_name: string } | null;
}

const UNKNOWN = "Unknown";

const LOG_COLUMNS = [1.4, 1, 1.6, 1.4];

export default async function LogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const q = parseSearch(sp.q);

  return (
    <div className="flex flex-col gap-6">
      <PageHero heading="Booking Logs" leadingText="Track and view all booking logs to this application." />
      <ListSearch label="Search logs" placeholder="Search by guest, action or admin" />
      <Suspense key={`${q}-${page}`} fallback={<RowsSkeleton rows={8} columns={LOG_COLUMNS} />}>
        <LogsResults q={q} page={page} />
      </Suspense>
    </div>
  );
}

async function LogsResults({ q, page }: { q: string; page: number }) {
  const [from, to] = pageRange(page);
  let query = supabaseAdmin
    .from("booking_logs")
    .select("*, bookings(guest_name), admins(full_name)", { count: "exact" })
    .order("logged_at", { ascending: false });
  for (const word of searchWords(q)) {
    const [bookings, admins] = await Promise.all([
      supabaseAdmin.from("bookings").select("id").ilike("guest_name", `%${word}%`),
      supabaseAdmin.from("admins").select("id").ilike("full_name", `%${word}%`),
    ]);
    query = query.or(
      wordFilter(word, ["action"], [
        { idColumn: "booking_id", ids: ids(bookings.data) },
        { idColumn: "admin_id", ids: ids(admins.data) },
      ]),
    );
  }
  const { data, count } = await query.range(from, to);

  const logs = (data ?? []) as BookingLogRow[];
  const total = count ?? 0;

  // Past the last page: PostgREST returns an error and no rows for an out-of-range .range().
  if (logs.length === 0 && page > 1) {
    return <PageOutOfRange href={listHref("/admin/logs", { q })} noun="logs" />;
  }
  if (logs.length === 0 && q) {
    return <NoSearchResults query={q} noun="logs" clearHref="/admin/logs" />;
  }

  const rows = logs.map((log) => ({
    id: log.id,
    href: `/admin/bookings/${log.booking_id}`,
    guest: log.bookings?.guest_name ?? log.booking_id.slice(0, 8),
    time: format(new Date(log.logged_at), "MMM d, yyyy HH:mm"),
    admin: log.admins?.full_name ?? UNKNOWN,
    action: log.action,
  }));

  return rows.length === 0 ? (
    <Card className="ui-fade">
      <EmptyState
        title="No logs yet"
        description="Every booking you create, update, confirm or cancel is recorded here."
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
                description={
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {row.time} · {row.admin}
                  </Text>
                }
                endContent={<StatusBadge kind="log" value={row.action} />}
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
                <TableHeaderCell>Timestamp</TableHeaderCell>
                <TableHeaderCell>Action</TableHeaderCell>
                <TableHeaderCell>Booking</TableHeaderCell>
                <TableHeaderCell>Admin</TableHeaderCell>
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
                    <StatusBadge kind="log" value={row.action} />
                  </TableCell>
                  <TableCell>
                    <Link href={row.href}>{row.guest}</Link>
                  </TableCell>
                  <TableCell>
                    <Text color={row.admin === UNKNOWN ? "secondary" : undefined}>{row.admin}</Text>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </div>
      <ServerPagination page={page} pageSize={PAGE_SIZE} totalItems={total} noun="logs" />
    </div>
  );
}
