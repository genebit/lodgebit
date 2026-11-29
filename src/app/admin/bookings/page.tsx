// Responsive contract: PageHero (New Booking wraps under the title on phones), the status
// tabs (scroll horizontally on phones), then the results: List rows on phones, Table on md+
// (see BookingsPageClient), and server pagination below.
// Data: filtered (?status=) and paginated (?page=) on the server, 20 rows per page. The
// results sit in a <Suspense> keyed by status + page, so every tab or page change shows a
// skeleton until the server responds.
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
import { Button } from "@astryxdesign/core/Button";
import { Plus } from "lucide-react";

export const metadata: Metadata = { title: "Bookings" };

interface BookingRow extends Booking {
  units: { name: string } | null;
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function BookingResults({ status, page }: { status: BookingStatusFilter; page: number }) {
  const supabase = await createClient();
  const [from, to] = pageRange(page);
  let query = supabase
    .from("bookings")
    .select("*, units(name)", { count: "exact" })
    .is("deleted_at", null)
    .order("check_in", { ascending: false });
  if (status !== "all") query = query.eq("status", status);
  const { data, count } = await query.range(from, to);

  const bookings = (data ?? []) as BookingRow[];
  const total = count ?? 0;

  // Past the last page: PostgREST returns an error and no rows for an out-of-range .range().
  if (bookings.length === 0 && page > 1) {
    const tabHref = status === "all" ? "/admin/bookings" : `/admin/bookings?status=${status}`;
    return <PageOutOfRange href={tabHref} noun="bookings" />;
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
            icon={<Plus className="h-4 w-4" />}
          />
        }
      />
      <BookingStatusTabs value={status} />
      <Suspense key={`${status}-${page}`} fallback={<RowsSkeleton rows={8} hasCheckbox columns={[3, 1.2, 1.4, 1.4, 0.6, 1]} />}>
        <BookingResults status={status} page={page} />
      </Suspense>
    </div>
  );
}
