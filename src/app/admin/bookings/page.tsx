// Responsive contract: PageHero (New Booking wraps under the title on phones), the status
// tabs (scroll horizontally on phones), then the results: List rows on phones, Table on md+
// (see BookingsPageClient), and server pagination below.
// Data: filtered (?status=), searched (?q=: guest name, contact, notes or unit name, every
// word must match) and paginated (?page=) on the server, 20 rows per page. The search field
// sits between the hero and the tabs. The results sit in a <Suspense> keyed by status + query
// + page, so every tab, search or page change shows a skeleton until the server responds.
import { Suspense } from "react";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Booking } from "@/types";
import BookingsPageClient from "@/components/admin/BookingsPageClient";
import BookingStatusTabs from "@/components/admin/BookingStatusTabs";
import { parseBookingStatus, type BookingStatusFilter } from "@/lib/booking-status";
import PageHero from "@/components/admin/PageHero";
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import ServerPagination from "@/components/admin/ServerPagination";
import PageOutOfRange from "@/components/admin/PageOutOfRange";
import { PAGE_SIZE, firstParam, pageRange, parsePage } from "@/lib/pagination";
import { ids, listHref, parseSearch, searchWords, wordFilter } from "@/lib/search";
import ListSearch from "@/components/admin/ListSearch";
import NoSearchResults from "@/components/admin/NoSearchResults";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "Bookings" };

interface BookingRow extends Booking {
  units: { name: string } | null;
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function BookingResults({ status, q, page }: { status: BookingStatusFilter; q: string; page: number }) {
  const supabase = await createClient();
  const [from, to] = pageRange(page);
  let query = supabase
    .from("bookings")
    .select("*, units(name)", { count: "exact" })
    .is("deleted_at", null)
    .order("check_in", { ascending: false });
  if (status !== "all") query = query.eq("status", status);
  for (const word of searchWords(q)) {
    const { data: units } = await supabase.from("units").select("id").ilike("name", `%${word}%`);
    query = query.or(
      wordFilter(word, ["guest_name", "guest_contact", "notes"], [
        { idColumn: "unit_id", ids: ids(units) },
      ]),
    );
  }
  const { data, count } = await query.range(from, to);

  const bookings = (data ?? []) as BookingRow[];
  const total = count ?? 0;
  const tabHref = listHref("/admin/bookings", { status: status === "all" ? undefined : status });

  // Past the last page: PostgREST returns an error and no rows for an out-of-range .range().
  if (bookings.length === 0 && page > 1) {
    return <PageOutOfRange href={listHref("/admin/bookings", { status: status === "all" ? undefined : status, q })} noun="bookings" />;
  }
  if (bookings.length === 0 && q) {
    return <NoSearchResults query={q} noun="bookings" clearHref={tabHref} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <BookingsPageClient bookings={bookings} status={status} totalCount={total} />
      <ServerPagination page={page} pageSize={PAGE_SIZE} totalItems={total} noun="bookings" />
    </div>
  );
}

export default async function BookingsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const status = parseBookingStatus(firstParam(params.status));
  const page = parsePage(params.page);
  const q = parseSearch(params.q);

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        heading="Bookings"
        leadingText="Track, manage, and update all guest reservations and stay details."
        actions={
          <Button
            href="/admin/bookings/new"
            variant="primary"
            label="New Booking"
            icon={<Icon name="newBooking" size={18} />}
          />
        }
      />
      <ListSearch label="Search bookings" placeholder="Search by guest, contact, unit or notes" />
      <BookingStatusTabs value={status} />
      <Suspense key={`${status}-${q}-${page}`} fallback={<RowsSkeleton rows={8} hasCheckbox columns={[3, 1.2, 1.4, 1.4, 0.6, 1]} />}>
        <BookingResults status={status} q={q} page={page} />
      </Suspense>
    </div>
  );
}
