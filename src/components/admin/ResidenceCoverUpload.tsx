"use client";

// Responsive contract: 16:9 cover preview, full width on phones and capped at 384px from sm;
// the upload button is full-width on phones. While the upload and save requests run, a
// Skeleton fills the preview frame (aria-busy) until the new cover URL is saved.

import { useState, useRef } from "react";
import Image from "next/image";
import { Upload, ImageIcon } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";

interface ResidenceCoverUploadProps {
  residenceId: string;
  currentCoverUrl: string | null;
}

export default function ResidenceCoverUpload({ residenceId, currentCoverUrl }: ResidenceCoverUploadProps) {
  const [coverUrl, setCoverUrl] = useState<string | null>(currentCoverUrl);
  const [imgError, setImgError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const showToast = useToast();

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowed = ["image/png", "image/jpeg"];
    if (!allowed.includes(file.type)) {
      showToast({ body: "Only PNG and JPG files are allowed.", type: "error" });
      if (fileRef.current) fileRef.current.value = "";
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${residenceId}/cover-${Date.now()}.${ext}`;

      // 1. Get signed upload URL
      const signRes = await fetch("/api/upload/signed-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bucket: "residence-covers", path }),
      });
      if (!signRes.ok) throw new Error("Failed to get upload URL");
      const { signedUrl, publicUrl } = await signRes.json();

      // 2. Upload to Supabase Storage
      const uploadRes = await fetch(signedUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!uploadRes.ok) throw new Error("Upload failed");

      // 3. Save URL to residence record
      const saveRes = await fetch(`/api/residences/${residenceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cover_image_url: publicUrl }),
      });
      if (!saveRes.ok) throw new Error("Failed to save cover image");

      setCoverUrl(publicUrl);
      setImgError(false);
      showToast({ body: "Cover image updated" });
    } catch (err) {
      showToast({ body: err instanceof Error ? err.message : "Upload failed", type: "error" });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-muted sm:max-w-sm"
        aria-busy={uploading || undefined}
      >
        {uploading ? (
          <Skeleton radius="none" />
        ) : coverUrl && !imgError ? (
          <Image
            src={coverUrl}
            alt="Cover"
            fill
            sizes="(max-width: 640px) 100vw, 384px"
            className="object-cover"
            onError={() => setImgError(true)}
            unoptimized
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageIcon className="h-8 w-8" aria-hidden />
            <Text type="supporting" color="secondary">
              {imgError ? "Failed to load image" : "No cover image yet"}
            </Text>
          </div>
        )}
      </div>

      <div className="flex flex-col items-start gap-2">
        <input ref={fileRef} type="file" accept="image/png,image/jpeg" className="hidden" onChange={handleUpload} />
        <Button
          type="button"
          label={uploading ? "Uploading…" : coverUrl ? "Replace Cover" : "Upload Cover"}
          variant="secondary"
          icon={<Upload className="h-4 w-4" />}
          onClick={() => fileRef.current?.click()}
          isLoading={uploading}
          className="w-full sm:w-auto"
        />
        <Text type="supporting" color="secondary" display="block" textWrap="pretty">
          PNG and JPG only. This image appears as the hero background on the public page.
        </Text>
      </div>
    </div>
  );
}
