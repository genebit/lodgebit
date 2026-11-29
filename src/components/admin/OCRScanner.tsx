"use client";

/*
 * Responsive contract (contract capture):
 * - Phones: the whole capture zone is one large tap target that opens the camera
 *   (native file input, `capture="environment"`); the Scan button spans the width below `sm`.
 * - sm+: same zone (also accepts a dropped image), Scan button sizes to its label.
 */
import { useState, useRef } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { ScanText, Camera } from "lucide-react";
import type { OcrExtractedData } from "@/types";

interface OCRScannerProps {
  bookingId: string;
  onExtracted: (data: OcrExtractedData) => void;
}

export default function OCRScanner({ bookingId, onExtracted }: OCRScannerProps) {
  const [preview, setPreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const showToast = useToast();

  function showPreview(file: File | undefined) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    showPreview(e.target.files?.[0]);
  }

  function handleDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    const file = files?.[0];
    if (!file || !file.type.startsWith("image/") || !fileRef.current) return;
    // Put the dropped file on the input so the scan reads it exactly like a picked one.
    fileRef.current.files = files;
    showPreview(file);
  }

  async function handleScan() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      showToast({ body: "Please capture or select an image first", type: "error" });
      return;
    }

    setScanning(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("booking_id", bookingId);

      const res = await fetch("/api/ocr", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        showToast({ body: typeof err.error === "string" ? err.error : "OCR failed", type: "error" });
        return;
      }

      const { extractedData } = await res.json();
      showToast({ body: "Contract scanned successfully" });
      onExtracted(extractedData);
    } catch {
      showToast({ body: "OCR processing failed", type: "error" });
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label
        htmlFor="contract_image"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-4 text-center transition-colors hover:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${
          isDragging ? "border-primary bg-muted" : "border-border"
        } ${preview ? "" : "min-h-56"}`}
      >
        <input
          id="contract_image"
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="sr-only"
        />
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview, not optimizable */}
            <img
              src={preview}
              alt="Contract preview"
              className="max-h-[420px] w-full rounded-md object-contain"
            />
            <Text color="secondary">Tap to retake or choose another image</Text>
          </>
        ) : (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
              <Camera className="h-6 w-6" aria-hidden />
            </span>
            <span className="flex flex-col gap-1">
              <Text weight="semibold">
                <span className="md:hidden">Tap to take a photo</span>
                <span className="hidden md:inline">Choose an image</span>
              </Text>
              <Text color="secondary">
                <span className="md:hidden">or pick one from your gallery</span>
                <span className="hidden md:inline">or drop it here</span>
              </Text>
            </span>
          </>
        )}
      </label>

      {scanning && (
        <div className="flex flex-col gap-2" aria-live="polite">
          <Skeleton width="75%" height={16} />
          <Skeleton width="50%" height={16} index={1} />
          <Skeleton width="66.666%" height={16} index={2} />
          <Text color="secondary">Scanning contract…</Text>
        </div>
      )}

      <div className="w-full sm:w-auto sm:self-start">
        <Button
          label={scanning ? "Scanning…" : "Scan Contract"}
          variant="primary"
          width="100%"
          icon={<ScanText className="h-4 w-4" />}
          onClick={handleScan}
          isLoading={scanning}
          isDisabled={!preview}
        />
      </div>
    </div>
  );
}
