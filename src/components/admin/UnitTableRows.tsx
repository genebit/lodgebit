"use client";

// Responsive contract: two renderings of the same unit rows, swapped by the parent with
// `md:hidden` / `hidden md:block`. Phones (<md) get `UnitListRows` (List rows: selection
// checkbox, unit name, "Residence · Type · Capacity", availability badge + price; tap opens
// the editor). md+ gets the default export, the Table body with one column per field.
// Rows in `busyIds` (a bulk availability update is saving/reloading) show a Skeleton in place
// of their availability badge.
import { useRouter } from "next/navigation";
import { TableBody, TableCell, TableRow } from "@astryxdesign/core/Table";
import { List, ListItem } from "@astryxdesign/core/List";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusBadge } from "@/components/admin/StatusBadge";
import type { Unit } from "@/types";

interface UnitRow extends Unit {
  residences: { name: string } | null;
}

interface Props {
  units: UnitRow[];
  selectedIds?: Set<string>;
  onToggle?: (id: string) => void;
  /** Rows whose availability is being updated on the server. */
  busyIds?: Set<string>;
}

const editHref = (id: string) => `/admin/units/${id}/edit`;

function formatPrice(price: number | null) {
  return price != null ? `₱${Number(price).toLocaleString()}` : null;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function availabilityValue(unit: Unit) {
  return unit.is_available ? "available" : "unavailable";
}

function Availability({ unit, isBusy }: { unit: Unit; isBusy: boolean }) {
  if (isBusy) return <Skeleton width={84} height={22} radius="rounded" />;
  return <StatusBadge kind="availability" value={availabilityValue(unit)} />;
}

/** Phone rendering: one List row per unit. */
export function UnitListRows({ units, selectedIds, onToggle, busyIds }: Props) {
  return (
    <List hasDividers edge="flush">
      {units.map((unit) => {
        const isSelected = selectedIds?.has(unit.id) ?? false;
        const meta = [
          unit.residences?.name,
          capitalize(unit.unit_type),
          unit.capacity != null ? `${unit.capacity}\u00a0guests` : null,
        ]
          .filter(Boolean)
          .join(" · ");
        const price = formatPrice(unit.price_per_night);

        return (
          <ListItem
            key={unit.id}
            href={editHref(unit.id)}
            label={unit.name}
            description={
              <Text type="supporting" color="secondary" textWrap="pretty">
                {meta}
              </Text>
            }
            startContent={
              onToggle && (
                <CheckboxInput
                  value={isSelected}
                  onChange={() => onToggle(unit.id)}
                  label={`Select ${unit.name}`}
                  isLabelHidden
                />
              )
            }
            endContent={
              <div className="flex flex-col items-end gap-1">
                <Availability unit={unit} isBusy={busyIds?.has(unit.id) ?? false} />
                {price && (
                  <Text type="supporting" color="secondary" hasTabularNumbers>
                    {price}
                  </Text>
                )}
              </div>
            }
          />
        );
      })}
    </List>
  );
}

/** md+ rendering: the Table body. The whole row opens the editor; the name is also a real link. */
export default function UnitTableRows({ units, selectedIds, onToggle, busyIds }: Props) {
  const router = useRouter();
  const selectable = !!onToggle;

  return (
    <TableBody>
      {units.map((unit) => {
        const isSelected = selectedIds?.has(unit.id) ?? false;
        const price = formatPrice(unit.price_per_night);
        return (
          <TableRow
            key={unit.id}
            className={`cursor-pointer ${isSelected ? "bg-muted/40" : ""}`}
            onClick={() => router.push(editHref(unit.id))}
          >
            {selectable && (
              <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                <CheckboxInput
                  value={isSelected}
                  onChange={() => onToggle?.(unit.id)}
                  label={`Select ${unit.name}`}
                  isLabelHidden
                />
              </TableCell>
            )}
            <TableCell>
              <Link href={editHref(unit.id)} color="primary" weight="medium" onClick={(e) => e.stopPropagation()}>
                {unit.name}
              </Link>
            </TableCell>
            <TableCell>
              <Text color={unit.residences ? "primary" : "secondary"}>{unit.residences?.name ?? "-"}</Text>
            </TableCell>
            <TableCell>{capitalize(unit.unit_type)}</TableCell>
            <TableCell>
              <Text hasTabularNumbers color={unit.capacity != null ? "primary" : "secondary"}>
                {unit.capacity ?? "-"}
              </Text>
            </TableCell>
            <TableCell>
              <Text hasTabularNumbers color={price ? "primary" : "secondary"}>
                {price ?? "-"}
              </Text>
            </TableCell>
            <TableCell>
              <Availability unit={unit} isBusy={busyIds?.has(unit.id) ?? false} />
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  );
}
