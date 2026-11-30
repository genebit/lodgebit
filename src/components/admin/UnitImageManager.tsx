"use client";

// Responsive contract: thumbnail Grid that reflows (min 140px per tile, so two per row at 390).
// Each tile shows its cover badge or "Set cover" button plus a delete button below the image,
// always visible (not hover-only) so phones can reach them. Upload button is full-width on phones.
// While an upload runs, one square Skeleton tile per pending file sits at the end of the grid
// (each is replaced as its record saves); a tile being deleted or made cover shows its button
// loading and the grid is aria-busy.

import { useState, useRef } from "react";
import Image from "next/image";
import { Upload, Trash2, Star, ImageIcon } from "lucide-react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import type { UnitImage } from "@/types";

interface UnitImageManagerProps {
  unitId: string;
  initialImages: UnitImage[];
}

export default function UnitImageManager({ unitId, initialImages }: UnitImageManagerProps) {
  const [images, setImages] = useState<UnitImage[]>(initialImages);
  const [uploading, setUploading] = useState(false);
  // Files of the current upload not saved yet (one Skeleton tile each).
  const [pendingUploads, setPendingUploads] = useState(0);
  // Tiles with a delete / set-cover request in flight, and which one.
  const [busy, setBusy] = useState<Map<string, "delete" | "cover">>(new Map());
  // The photo waiting for the delete confirmation.
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  function markBusy(id: string, action: "delete" | "cover" | null) {
    setBusy((prev) => {
      const next = new Map(prev);
      if (action) next.set(id, action);
      else next.delete(id);
      return next;
    });
  }
  const fileRef = useRef<HTMLInputElement>(null);
  const showToast = useToast();

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    const allowed = ["image/png", "image/jpeg"];
    const invalid = files.filter((f) => !allowed.includes(f.type));
    if (invalid.length) {
      showToast({ body: "Only PNG and JPG files are allowed.", type: "error" });
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setUploading(true);
    setPendingUploads(files.length);
    try {
      for (const file of files) {
        const ext = file.name.split(".").pop() ?? "jpg";
        const path = `${unitId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

        // 1. Get signed upload URL
        const signRes = await fetch("/api/upload/signed-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ bucket: "unit-images", path }),
        });
        if (!signRes.ok) throw new Error("Failed to get upload URL");
        const { signedUrl } = await signRes.json();

        // 2. Upload directly to Supabase Storage
        const uploadRes = await fetch(signedUrl, {
          method: "PUT",
          body: file,
          headers: { "Content-Type": file.type },
        });
        if (!uploadRes.ok) throw new Error("Upload failed");

        // 3. Save image record in DB
        const saveRes = await fetch("/api/unit-images", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            unit_id: unitId,
            path,
            is_cover: images.length === 0, // first image is cover
          }),
        });
        if (!saveRes.ok) throw new Error("Failed to save image record");
        const saved: UnitImage = await saveRes.json();
        setImages((prev) => [...prev, saved]);
        setPendingUploads((n) => Math.max(0, n - 1));
      }
      showToast({ body: "Image(s) uploaded successfully" });
    } catch (err) {
      showToast({ body: err instanceof Error ? err.message : "Upload failed", type: "error" });
    } finally {
      setUploading(false);
      setPendingUploads(0);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleDelete(id: string) {
    markBusy(id, "delete");
    const res = await fetch(`/api/unit-images/${id}`, { method: "DELETE" });
    markBusy(id, null);
    if (!res.ok) {
      showToast({ body: "Failed to delete image", type: "error" });
      return;
    }
    setImages((prev) => prev.filter((img) => img.id !== id));
    showToast({ body: "Image deleted" });
  }

  async function handleSetCover(id: string) {
    markBusy(id, "cover");
    const res = await fetch(`/api/unit-images/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_cover: true }),
    });
    markBusy(id, null);
    if (!res.ok) {
      showToast({ body: "Failed to set cover", type: "error" });
      return;
    }
    setImages((prev) => prev.map((img) => ({ ...img, is_cover: img.id === id })));
    showToast({ body: "Cover image updated" });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col items-start gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg"
          multiple
          className="hidden"
          onChange={handleUpload}
        />
        <Button
          type="button"
          label={uploading ? "Uploading…" : "Upload Images"}
          variant="secondary"
          icon={<Upload className="h-4 w-4" />}
          onClick={() => fileRef.current?.click()}
          isLoading={uploading}
          className="w-full sm:w-auto"
        />
        <Text type="supporting" color="secondary" display="block" textWrap="pretty">
          PNG and JPG only. You can select multiple images. The first image is set as cover automatically.
        </Text>
      </div>

      {images.length > 0 || pendingUploads > 0 ? (
        <Grid columns={{ minWidth: 140 }} gap={3} aria-busy={pendingUploads > 0 || busy.size > 0 || undefined}>
          {images.map((img) => (
            <div
              key={img.id}
              aria-busy={busy.has(img.id) || undefined}
              className={`ui-enter flex flex-col overflow-hidden rounded-lg border bg-card ${
                img.is_cover ? "border-primary" : "border-border"
              }`}
            >
              <div className="relative aspect-square bg-muted">
                <Image
                  src={img.image_url}
                  alt={img.caption ?? "Unit image"}
                  fill
                  sizes="(max-width: 640px) 50vw, 200px"
                  className="object-cover"
                />
              </div>
              {/* Controls stay visible (no hover-only reveal) so they work on touch. */}
              <div className="flex min-h-11 items-center justify-between gap-1 px-2 py-1">
                {img.is_cover ? (
                  <Badge variant="blue" label="Cover" icon={<Star className="h-3 w-3" />} />
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    label="Set cover"
                    icon={<Star className="h-4 w-4" />}
                    onClick={() => handleSetCover(img.id)}
                    isLoading={busy.get(img.id) === "cover"}
                    isDisabled={busy.get(img.id) === "delete"}
                  />
                )}
                <IconButton
                  size="sm"
                  variant="ghost"
                  label="Delete image"
                  tooltip="Delete"
                  icon={<Trash2 className="h-4 w-4" />}
                  onClick={() => setConfirmingId(img.id)}
                  isLoading={busy.get(img.id) === "delete"}
                  isDisabled={busy.get(img.id) === "cover"}
                />
              </div>
            </div>
          ))}
          {Array.from({ length: pendingUploads }, (_, i) => (
            <div key={`pending-${i}`} className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
              <div className="aspect-square">
                <Skeleton radius="none" index={i} />
              </div>
              <div className="flex min-h-11 items-center justify-between gap-1 px-2 py-1">
                <Skeleton width={72} height={20} index={i} />
                <Skeleton width={24} height={24} index={i} />
              </div>
            </div>
          ))}
        </Grid>
      ) : (
        <div className="rounded-lg border border-dashed border-border">
          <EmptyState
            isCompact
            title="No photos yet"
            description="Upload some photos to display them on the guest page."
            icon={<ImageIcon className="h-6 w-6" />}
          />
        </div>
      )}
      <AlertDialog
        isOpen={confirmingId !== null}
        onOpenChange={(open) => !open && setConfirmingId(null)}
        title="Delete this photo?"
        description="It is removed from the unit and its public gallery. This can't be undone."
        actionLabel="Delete photo"
        onAction={() => {
          if (confirmingId) void handleDelete(confirmingId);
          setConfirmingId(null);
        }}
      />
    </div>
  );
}
