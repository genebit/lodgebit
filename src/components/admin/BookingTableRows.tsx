"use client";

// Responsive contract: two renderings of the same booking rows, swapped by the parent with
// `md:hidden` / `hidden md:block`. Phones (<md) get `BookingListRows` (List rows: selection
// checkbox, guest name, "Unit · check-in to check-out", status badge; tapping the row body
// opens the booking). md+ gets the default export, the Table body (Guest, Unit, Check-in, Check-out, Pax, Status).
import { useRouter } from "next/navigation";
import { TableBody, TableCell, TableRow } from "@astryxdesign/core/Table";
import { List, ListItem } from "@astryxdesign/core/List";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { format } from "date-fns";
import { StatusBadge } from "@/components/admin/StatusBadge";
import type { Booking } from "@/types";

interface BookingRow extends Booking {
  units: { name: string } | null;
}

interface Props {
  bookings: BookingRow[];
  selectedIds?: Set<string>;
  onToggle?: (id: string) => void;
}

const detailHref = (id: string) => `/admin/bookings/${id}`;

function formatDate(value: string, pattern = "MMM d, yyyy") {
  return format(new Date(value), pattern);
}

/** Phone rendering: one List row per booking. */
export function BookingListRows({ bookings, selectedIds, onToggle }: Props) {
  return (
    <List hasDividers edge="flush">
      {bookings.map((booking) => {
        const isSelected = selectedIds?.has(booking.id) ?? false;
        const stay = `${formatDate(booking.check_in, "MMM d")} to ${formatDate(booking.check_out)}`;
        const meta = [booking.units?.name, stay].filter(Boolean).join(" · ");

        return (
          <ListItem
            key={booking.id}
            href={detailHref(booking.id)}
            isSelected={isSelected}
            label={booking.guest_name}
            description={
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {meta}
              </Text>
            }
            startContent={
              onToggle && (
                <CheckboxInput
                  value={isSelected}
                  onChange={() => onToggle(booking.id)}
                  label={`Select ${booking.guest_name}`}
                  isLabelHidden
                />
              )
            }
            endContent={<StatusBadge kind="booking" value={booking.status} />}
          />
        );
      })}
    </List>
  );
}

/** md+ rendering: the Table body. The whole row opens the booking; the guest name is also a real link. */
export default function BookingTableRows({ bookings, selectedIds, onToggle }: Props) {
  const router = useRouter();
  const selectable = !!onToggle;

  return (
    <TableBody>
      {bookings.map((booking) => {
        const isSelected = selectedIds?.has(booking.id) ?? false;
        return (
          <TableRow
            key={booking.id}
            className={`cursor-pointer ${isSelected ? "bg-muted/40" : ""}`}
            onClick={() => router.push(detailHref(booking.id))}
          >
            {selectable && (
              <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                <CheckboxInput
                  value={isSelected}
                  onChange={() => onToggle?.(booking.id)}
                  label={`Select ${booking.guest_name}`}
                  isLabelHidden
                />
              </TableCell>
            )}
            <TableCell>
              <Link
                href={detailHref(booking.id)}
                color="primary"
                weight="medium"
                onClick={(e) => e.stopPropagation()}
              >
                {booking.guest_name}
              </Link>
              {booking.guest_contact && (
                <Text type="supporting" color="secondary" display="block" hasTabularNumbers>
                  {booking.guest_contact}
                </Text>
              )}
            </TableCell>
            <TableCell>{booking.units?.name ?? "-"}</TableCell>
            <TableCell className="whitespace-nowrap">{formatDate(booking.check_in)}</TableCell>
            <TableCell className="whitespace-nowrap">{formatDate(booking.check_out)}</TableCell>
            <TableCell>{booking.pax ?? "-"}</TableCell>
            <TableCell>
              <StatusBadge kind="booking" value={booking.status} />
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  );
}
