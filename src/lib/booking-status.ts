/** Booking status filter tabs, shared by the bookings page (server) and its tab strip (client). */
export const BOOKING_STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export type BookingStatusFilter = (typeof BOOKING_STATUS_TABS)[number]["value"];

export function parseBookingStatus(value: string | undefined): BookingStatusFilter {
  return BOOKING_STATUS_TABS.some((t) => t.value === value) ? (value as BookingStatusFilter) : "all";
}
