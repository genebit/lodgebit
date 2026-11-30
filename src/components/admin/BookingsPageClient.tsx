"use client";

// Responsive contract (test widths 390 and 1280, no horizontal page scroll at 390):
// - Phones (<md): a "Select all" row, then a List of booking rows (checkbox, guest name,
//   "Unit · check-in to check-out", status badge; tapping the row body opens the booking).
//   Only this "Select all" is visible below md.
// - md+: an Astryx Table (Guest, Unit, Check-in, Check-out, Pax, Status) with the
//   select-all checkbox in its header row; clicking a row opens the booking.
// - The bulk bar ("N selected", Bulk status, Apply, Delete, Clear) is one sticky, elevated
//   strip for both layouts; on phones the status selector and actions wrap to a second line.
// - No bookings: an EmptyState with the New Booking action (status-aware under a tab filter).
// - While a bulk action and the server refresh after it are in flight, the rows are replaced
//   by a RowsSkeleton so the server request is visible.

import { useState, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { Table, TableHeader, TableHeaderCell, TableRow } from "@astryxdesign/core/Table";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { useToast } from "@astryxdesign/core/Toast";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Text } from "@astryxdesign/core/Text";
import { Trash2, ClipboardList } from "lucide-react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import BookingTableRows, { BookingListRows } from "@/components/admin/BookingTableRows";
import RowsSkeleton from "@/components/admin/RowsSkeleton";
import type { BookingStatusFilter } from "@/lib/booking-status";
import type { Booking } from "@/types";
import { Icon } from "@/components/Icon";
import { useSheetPresentation } from "@/lib/sheet-presentation";

interface BookingRow extends Booking {
  units: { name: string } | null;
}

interface Props {
  bookings: BookingRow[];
  status: BookingStatusFilter;
  totalCount: number;
}

const statusOptions = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export default function BookingsPageClient({ bookings, status }: Props) {
  const router = useRouter();
  const showToast = useToast();
  // Bottom sheets only on phones held upright (see src/lib/sheet-presentation.ts).
  const sheetPresentation = useSheetPresentation();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [bulkStatus, setBulkStatus] = useState<string>("confirmed");
  const [isPending, startTransition] = useTransition();

  const allIds = bookings.map((b) => b.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id));
  const selectAllValue: boolean | "indeterminate" = allSelected
    ? true
    : selectedIds.size > 0
      ? "indeterminate"
      : false;

  const handleToggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleAll = useCallback(() => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allIds));
    }
  }, [allSelected, allIds]);

  async function handleBulkDelete() {
    if (selectedIds.size === 0) return;
    startTransition(async () => {
      const res = await fetch("/api/bookings/bulk-delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selectedIds] }),
      });

      if (!res.ok) {
        const err = await res.json();
        showToast({
          body: typeof err.error === "string" ? err.error : "Delete failed",
          type: "error",
        });
        return;
      }

      showToast({ body: `${selectedIds.size} booking(s) deleted` });
      setSelectedIds(new Set());
      router.refresh();
    });
  }

  async function handleBulkUpdate() {
    if (selectedIds.size === 0) return;
    startTransition(async () => {
      const res = await fetch("/api/bookings/bulk-status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selectedIds], status: bulkStatus }),
      });

      if (!res.ok) {
        const err = await res.json();
        showToast({
          body: typeof err.error === "string" ? err.error : "Bulk update failed",
          type: "error",
        });
        return;
      }

      showToast({ body: `${selectedIds.size} booking(s) updated to "${bulkStatus}"` });
      setSelectedIds(new Set());
      router.refresh();
    });
  }

  if (bookings.length === 0) {
    const filtered = status !== "all";
    return (
      <div className="ui-fade">
        <EmptyState
          title={filtered ? `No ${status} bookings` : "No bookings yet"}
          description={
            filtered
              ? "Bookings with this status will appear here."
              : "Add a booking to start tracking stays, payments and guest IDs."
          }
          icon={<ClipboardList className="h-8 w-8" />}
          actions={
            <Button
              href="/admin/bookings/new"
              variant="primary"
              label="New Booking"
              icon={<Icon name="newBooking" size={18} />}
            />
          }
        />
      </div>
    );
  }

  return (
    <div className="ui-fade flex flex-col gap-3">
      {selectedIds.size > 0 && (
        // Sticky, elevated strip so the bulk actions stay in reach while scrolling a long list.
        <Card elevation="med" padding={2} className="bulk-action-bar ui-enter sticky top-2 z-10">
          <div className="flex flex-wrap items-center gap-2">
            <Text weight="medium" hasTabularNumbers className="mr-auto pl-1">
              {selectedIds.size} selected
            </Text>
            <Button
              size="sm"
              variant="ghost"
              label="Clear"
              onClick={() => setSelectedIds(new Set())}
              className="sm:order-last"
            />
            <div className="flex w-full items-center gap-2 sm:w-auto">
              <div className="min-w-0 flex-1 sm:w-36 sm:flex-none">
                <Selector
                  label="Bulk status"
                  isLabelHidden
                  size="sm"
                  width="100%"
                  presentation={sheetPresentation}
                  options={statusOptions}
                  value={bulkStatus}
                  onChange={(value) => {
                    if (value) setBulkStatus(value);
                  }}
                />
              </div>
              <Button
                size="sm"
                variant="primary"
                label={isPending ? "Updating…" : "Apply"}
                onClick={handleBulkUpdate}
                isDisabled={isPending}
                className="shrink-0"
              />
              <Button
                size="sm"
                variant="destructive"
                label="Delete"
                icon={<Trash2 className="h-3.5 w-3.5" />}
                onClick={() => setIsConfirmingDelete(true)}
                isDisabled={isPending}
                className="shrink-0"
              />
            </div>
          </div>
        </Card>
      )}

      {isPending ? (
        <RowsSkeleton rows={Math.min(Math.max(bookings.length, 3), 8)} hasCheckbox />
      ) : (
        <>
      {/* Phones: select-all row + List (this is the only visible "Select all" below md) */}
      <div className="md:hidden">
        <div className="border-b border-border pb-2">
          <CheckboxInput value={selectAllValue} onChange={handleToggleAll} label="Select all" />
        </div>
        <BookingListRows bookings={bookings} selectedIds={selectedIds} onToggle={handleToggle} />
      </div>

      {/* md+: Table */}
      <div className="hidden md:block rounded-lg border border-border bg-card overflow-hidden">
        <Table hasHover>
          <TableHeader>
            <TableRow isHeaderRow>
              <TableHeaderCell className="w-10">
                <CheckboxInput value={selectAllValue} onChange={handleToggleAll} label="Select all" isLabelHidden />
              </TableHeaderCell>
              <TableHeaderCell>Guest</TableHeaderCell>
              <TableHeaderCell>Unit</TableHeaderCell>
              <TableHeaderCell>Check-in</TableHeaderCell>
              <TableHeaderCell>Check-out</TableHeaderCell>
              <TableHeaderCell>Pax</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <BookingTableRows bookings={bookings} selectedIds={selectedIds} onToggle={handleToggle} />
        </Table>
      </div>
        </>
      )}
      <AlertDialog
        isOpen={isConfirmingDelete}
        onOpenChange={setIsConfirmingDelete}
        title={`Delete ${selectedIds.size} ${selectedIds.size === 1 ? "booking" : "bookings"}?`}
        description="They are removed from the bookings list, the calendars and the dashboard. This can't be undone from the app."
        actionLabel={selectedIds.size === 1 ? "Delete booking" : "Delete bookings"}
        onAction={() => {
          setIsConfirmingDelete(false);
          void handleBulkDelete();
        }}
      />
    </div>
  );
}
