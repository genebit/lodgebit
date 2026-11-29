"use client";

// Responsive contract (test widths 390 and 1280, no horizontal page scroll at 390):
// - Phones (<md): a "Select all" row, then a List of unit rows (checkbox, name, meta line,
//   availability badge + price; tap opens the editor). Only this "Select all" is visible.
// - md+: an Astryx Table with the select-all checkbox in its header row.
// - The bulk action bar ("N selected", Mark Available / Mark Unavailable, Clear) wraps on phones.
// - Rows come one server page at a time, so selection is per page. While a bulk update and the
//   router.refresh() that reloads the page run, the affected rows show a Skeleton in place of
//   their availability badge and the list is aria-busy.
import { useState, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Table, TableHeader, TableHeaderCell, TableRow } from "@astryxdesign/core/Table";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { BedDouble, Plus } from "lucide-react";
import UnitTableRows, { UnitListRows } from "@/components/admin/UnitTableRows";
import type { Unit } from "@/types";

interface UnitRow extends Unit {
  residences: { name: string } | null;
}

interface Props {
  units: UnitRow[];
}

export default function UnitsPageClient({ units }: Props) {
  const router = useRouter();
  const showToast = useToast();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();
  const [isRefreshing, startRefresh] = useTransition();
  // Rows being updated (bulk mutation + the refresh that reloads them) and which button ran it.
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
  const [pendingAction, setPendingAction] = useState<boolean | null>(null);
  const isBusy = isPending || isRefreshing;
  const busyIds = isBusy ? pendingIds : undefined;

  const allIds = units.map((u) => u.id);
  const allSelected = allIds.length > 0 && allIds.every((id) => selectedIds.has(id));
  const selectAllValue = allSelected ? true : selectedIds.size > 0 ? "indeterminate" : false;

  const handleToggle = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleToggleAll = useCallback(() => {
    setSelectedIds(allSelected ? new Set() : new Set(allIds));
  }, [allSelected, allIds]);

  function handleBulkAvailability(is_available: boolean) {
    // Set outside the transition so the busy rows render immediately.
    setPendingIds(new Set(selectedIds));
    setPendingAction(is_available);
    startTransition(async () => {
      const res = await fetch("/api/units/bulk-availability", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [...selectedIds], is_available }),
      });

      if (!res.ok) {
        setPendingIds(new Set());
        const err = await res.json();
        showToast({
          body: typeof err.error === "string" ? err.error : "Update failed",
          type: "error",
        });
        return;
      }

      showToast({
        body: `${selectedIds.size} unit(s) marked as ${is_available ? "available" : "unavailable"}`,
      });
      setSelectedIds(new Set());
      startRefresh(() => router.refresh());
    });
  }

  if (units.length === 0) {
    return (
      <EmptyState
        title="No units yet"
        description="Add your first unit to start taking bookings for it."
        icon={<BedDouble className="h-8 w-8" />}
        actions={
          <Button href="/admin/units/new" variant="primary" label="New Unit" icon={<Plus className="h-4 w-4" />} />
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {selectedIds.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2">
          <span className="mr-auto">
            <Text weight="medium" hasTabularNumbers>
              {selectedIds.size} selected
            </Text>
          </span>
          {/* Phones: count + Clear on the first line, bulk actions on the next. sm+: one line. */}
          <Button
            size="sm"
            variant="ghost"
            label="Clear"
            onClick={() => setSelectedIds(new Set())}
            className="sm:order-last"
          />
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Button
              size="sm"
              variant="secondary"
              label="Mark Available"
              onClick={() => handleBulkAvailability(true)}
              isLoading={isPending && pendingAction === true}
              isDisabled={isBusy}
            />
            <Button
              size="sm"
              variant="secondary"
              label="Mark Unavailable"
              onClick={() => handleBulkAvailability(false)}
              isLoading={isPending && pendingAction === false}
              isDisabled={isBusy}
            />
          </div>
        </div>
      )}

      {/* Phones: select-all row + List */}
      <div className="md:hidden" aria-busy={isBusy || undefined}>
        <div className="border-b border-border pb-2">
          <CheckboxInput value={selectAllValue} onChange={handleToggleAll} label="Select all" />
        </div>
        <UnitListRows units={units} selectedIds={selectedIds} onToggle={handleToggle} busyIds={busyIds} />
      </div>

      {/* md+: Table */}
      <div
        className="hidden md:block rounded-lg border border-border bg-card overflow-hidden"
        aria-busy={isBusy || undefined}
      >
        <Table hasHover>
          <TableHeader>
            <TableRow isHeaderRow>
              <TableHeaderCell className="w-10">
                <CheckboxInput value={selectAllValue} onChange={handleToggleAll} label="Select all" isLabelHidden />
              </TableHeaderCell>
              <TableHeaderCell>Name</TableHeaderCell>
              <TableHeaderCell>Residence</TableHeaderCell>
              <TableHeaderCell>Type</TableHeaderCell>
              <TableHeaderCell>Capacity</TableHeaderCell>
              <TableHeaderCell>Price/Night</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <UnitTableRows units={units} selectedIds={selectedIds} onToggle={handleToggle} busyIds={busyIds} />
        </Table>
      </div>
    </div>
  );
}
