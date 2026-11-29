// Responsive contract (390 and 1280, no horizontal scroll at 390): one column capped at
// 768px. PageHero carries the guest name with Back + Edit (actions wrap under the title on
// phones). The record panel is a Card with a MetadataList that auto-fills 280px tracks: one
// column on phones, two on md+. Guest IDs and Facebook panels follow as Cards.
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Pencil, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import PageHero from "@/components/admin/PageHero";
import { StatusBadge } from "@/components/admin/StatusBadge";
import GuestIDUploader from "@/components/admin/GuestIDUploader";
import FacebookPostButton from "@/components/admin/FacebookPostButton";
import type { Booking } from "@/types";

export const metadata: Metadata = { title: "Booking Details" };

interface BookingDetail extends Booking {
  units: {
    id: string;
    name: string;
    residence_id: string;
    residences: { name: string; facebook_page_id: string | null };
  } | null;
  guest_ids: {
    id: string;
    image_url: string;
    id_type: string | null;
    guest_name: string | null;
  }[];
  booking_logs: unknown[];
}

type GuestIdWithUrl = BookingDetail["guest_ids"][number] & { publicUrl: string };

function formatMoney(value: number | null) {
  return value != null ? `₱${Number(value).toLocaleString()}` : "-";
}

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("bookings")
    .select("*, units(id, name, residence_id, residences(name, facebook_page_id)), guest_ids(*), booking_logs(*)")
    .eq("id", id)
    .single();

  const booking = data as BookingDetail | null;
  if (!booking) notFound();

  const guestIdsWithUrls: GuestIdWithUrl[] = (booking.guest_ids ?? []).map((gid) => ({
    ...gid,
    publicUrl: supabase.storage.from("guest-ids").getPublicUrl(gid.image_url).data.publicUrl,
  }));

  const unit = booking.units;
  const hasFacebook = !!(unit?.residences?.facebook_page_id);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHero
        heading={booking.guest_name}
        leadingText="Booking details"
        actions={
          <>
            <Button
              href="/admin/bookings"
              variant="secondary"
              label="Back"
              icon={<ArrowLeft className="h-4 w-4" />}
            />
            <Button
              href={`/admin/bookings/${id}/edit`}
              variant="primary"
              label="Edit"
              icon={<Pencil className="h-4 w-4" />}
            />
          </>
        }
      />

      <Card>
        <MetadataList columns="multi">
          <MetadataListItem label="Status">
            <StatusBadge kind="booking" value={booking.status} />
          </MetadataListItem>
          <MetadataListItem label="Source">
            <StatusBadge kind="source" value={booking.source} label={booking.source === "ocr" ? "OCR" : "Manual"} />
          </MetadataListItem>
          <MetadataListItem label="Unit">{unit?.name ?? "-"}</MetadataListItem>
          <MetadataListItem label="Residence">{unit?.residences?.name ?? "-"}</MetadataListItem>
          <MetadataListItem label="Check-in">
            <Text hasTabularNumbers>{format(new Date(booking.check_in), "MMM d, yyyy")}</Text>
          </MetadataListItem>
          <MetadataListItem label="Check-out">
            <Text hasTabularNumbers>{format(new Date(booking.check_out), "MMM d, yyyy")}</Text>
          </MetadataListItem>
          <MetadataListItem label="Pax">
            <Text hasTabularNumbers>{booking.pax ?? "-"}</Text>
          </MetadataListItem>
          <MetadataListItem label="Contact">
            <Text hasTabularNumbers>{booking.guest_contact ?? "-"}</Text>
          </MetadataListItem>
          <MetadataListItem label="Total Amount">
            <Text hasTabularNumbers>{formatMoney(booking.total_amount)}</Text>
          </MetadataListItem>
          <MetadataListItem label="Amount Paid">
            <Text hasTabularNumbers>{formatMoney(booking.amount_paid)}</Text>
          </MetadataListItem>
          {booking.notes && (
            <MetadataListItem label="Notes">
              <Text textWrap="pretty" className="whitespace-pre-line">
                {booking.notes}
              </Text>
            </MetadataListItem>
          )}
        </MetadataList>
      </Card>

      <GuestIDUploader bookingId={id} existingIds={guestIdsWithUrls} />

      {hasFacebook && (
        <FacebookPostButton
          bookingId={id}
          guestName={booking.guest_name}
          checkIn={booking.check_in}
          checkOut={booking.check_out}
          unitName={unit?.name ?? ""}
        />
      )}
    </div>
  );
}
