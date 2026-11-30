"use client";

// Responsive contract: a Card panel. Existing ID thumbnails reflow 2 columns on phones, 3 from
// sm. ID Type + Name on ID stack on phones and sit side by side from sm. The native file
// input is visually hidden and opened by an Astryx Button; the chosen file name shows beside it.
// After an upload saves, router.refresh() reloads the booking's IDs from the server inside a
// transition; from the moment Upload is pressed until the refreshed list lands, a Skeleton tile
// holds the new ID's place in the grid and the grid is aria-busy.

import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Card } from "@astryxdesign/core/Card";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Upload, IdCard, ImageUp } from "lucide-react";
import { useSheetPresentation } from "@/lib/sheet-presentation";

interface GuestIDUploaderProps {
  bookingId: string;
  existingIds: {
    id: string;
    image_url: string;
    id_type: string | null;
    guest_name: string | null;
    publicUrl?: string;
  }[];
}

const idTypes = [
  { value: "passport", label: "Passport" },
  { value: "drivers_license", label: "Driver's License" },
  { value: "national_id", label: "National ID" },
  { value: "other", label: "Other" },
];

function idTypeLabel(value: string | null) {
  if (!value) return "ID";
  return idTypes.find((t) => t.value === value)?.label ?? value;
}

export default function GuestIDUploader({ bookingId, existingIds }: GuestIDUploaderProps) {
  const [idType, setIdType] = useState("national_id");
  const [guestName, setGuestName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const showToast = useToast();
  // Bottom sheets only on phones held upright (see src/lib/sheet-presentation.ts).
  const sheetPresentation = useSheetPresentation();
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const showPendingTile = uploading || isRefreshing;

  async function handleUpload() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      showToast({ body: "Please select a file first", type: "error" });
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${bookingId}/${Date.now()}.${ext}`;

      // Get signed upload URL
      const signRes = await fetch("/api/upload/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bucket: "guest-ids", path }),
      });

      if (!signRes.ok) throw new Error("Failed to get upload URL");
      const { signedUrl } = await signRes.json();

      // Upload to Supabase Storage
      const uploadRes = await fetch(signedUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });

      if (!uploadRes.ok) throw new Error("Upload failed");

      // Save guest_id record
      const saveRes = await fetch(`/api/bookings/${bookingId}/guest-ids`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: path, id_type: idType, guest_name: guestName }),
      });

      if (!saveRes.ok) throw new Error("Failed to save ID record");

      showToast({ body: "ID uploaded successfully" });
      if (fileRef.current) fileRef.current.value = "";
      setFileName(null);
      // Reload the server-rendered ID list so the new upload appears.
      startRefresh(() => router.refresh());
    } catch (err) {
      showToast({ body: err instanceof Error ? err.message : "Upload failed", type: "error" });
    } finally {
      setUploading(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2}>Guest IDs</Heading>
          <Text color="secondary" display="block">
            Photos of the IDs presented at check-in.
          </Text>
        </div>

        {(existingIds.length > 0 || showPendingTile) && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-busy={showPendingTile || undefined}>
            {existingIds.map((gid) => (
              <li key={gid.id} className="flex min-w-0 flex-col gap-1">
                {gid.publicUrl ? (
                  <a
                    href={gid.publicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-md border border-border"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={gid.publicUrl} alt={idTypeLabel(gid.id_type)} className="h-24 w-full object-cover" />
                  </a>
                ) : (
                  <div className="flex h-24 w-full items-center justify-center rounded-md border border-border bg-muted">
                    <IdCard className="h-6 w-6 text-muted-foreground" aria-hidden />
                  </div>
                )}
                <Text type="supporting" color="secondary" display="block" maxLines={1}>
                  {idTypeLabel(gid.id_type)}
                  {gid.guest_name ? ` · ${gid.guest_name}` : ""}
                </Text>
              </li>
            ))}
            {showPendingTile && (
              <li className="flex min-w-0 flex-col gap-1" aria-label="Uploading ID">
                <Skeleton height={96} />
                <Skeleton width="70%" height={14} />
              </li>
            )}
          </ul>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Selector
            label="ID Type"
            width="100%"
            options={idTypes}
            value={idType}
            onChange={(v) => {
              if (v) setIdType(v);
            }}
            presentation={sheetPresentation}
          />
          <TextInput
            label="Name on ID"
            width="100%"
            value={guestName}
            onChange={setGuestName}
            placeholder="As it appears on ID"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Text weight="medium" display="block" id="id_file_label">
            ID Image
          </Text>
          <input
            id="id_file"
            aria-labelledby="id_file_label"
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
            className="sr-only"
            tabIndex={-1}
          />
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <Button
              label={fileName ? "Change image" : "Choose image"}
              variant="secondary"
              icon={<ImageUp className="h-4 w-4" />}
              onClick={() => fileRef.current?.click()}
            />
            <Text color="secondary" maxLines={1} className="min-w-0">
              {fileName ?? "No file chosen"}
            </Text>
          </div>
        </div>

        <div>
          <Button
            label={uploading ? "Uploading…" : "Upload ID"}
            variant="primary"
            icon={<Upload className="h-4 w-4" />}
            onClick={handleUpload}
            isLoading={uploading}
            isDisabled={uploading}
          />
        </div>
      </div>
    </Card>
  );
}
