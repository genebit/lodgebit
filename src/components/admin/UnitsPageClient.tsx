"use client";

// Responsive contract (test widths 390 and 1280, no horizontal page scroll at 390):
// - A "Select all" row, then the units as Cards in a reflowing Grid (min 280px, max 3
//   columns), like the residences page: one column at 390, up to three at 1280.
// - The bulk action bar ("N selected", Mark Available / Mark Unavailable, Clear) wraps on phones.
// - Cards come one server page at a time, so selection is per page. While a bulk update and the
//   router.refresh() that reloads the page run, the affected cards show a Skeleton in place of
//   their availability badge and the grid is aria-busy.
import { useState, useCallback, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { BedDouble, Plus } from "lucide-react";
import UnitCard, { type UnitCardData } from "@/components/admin/UnitCard";

interface Props {
  units: UnitCardData[];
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
      <div className="ui-fade">
        <EmptyState
          title="No units yet"
          description="Add your first unit to start taking bookings for it."
          icon={<BedDouble className="h-8 w-8" />}
          actions={
            <Button href="/admin/units/new" variant="primary" label="New Unit" icon={<Plus className="h-4 w-4" />} />
          }
        />
      </div>
    );
  }

  return (
    <div className="ui-fade flex flex-col gap-3">
      {selectedIds.size > 0 && (
        <div className="ui-enter flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2">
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

      <div className="border-b border-border pb-2">
        <CheckboxInput value={selectAllValue} onChange={handleToggleAll} label="Select all" />
      </div>

      <div aria-busy={isBusy || undefined}>
        <Grid columns={{ minWidth: 280, max: 3 }} gap={4}>
          {units.map((unit) => (
            <UnitCard
              key={unit.id}
              unit={unit}
              isSelected={selectedIds.has(unit.id)}
              onToggle={handleToggle}
              isBusy={busyIds?.has(unit.id) ?? false}
            />
          ))}
        </Grid>
      </div>
    </div>
  );
}
