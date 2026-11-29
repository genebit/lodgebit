"use client";

/*
 * Responsive contract (scan contracts):
 * - All widths: one column capped at 640px, left-aligned under the page header.
 *   Step 1 (capture) is a Card; Step 2 (review & confirm) appears as a second Card below it
 *   once a scan returns, holding the BookingForm prefilled from OCR.
 * - Phones: the capture zone and Scan button are full width (see OCRScanner).
 * - The unit list for the booking form loads in the browser (GET /api/units): until it lands the
 *   form's Unit field is a Skeleton; if it fails the form shows an inline error Banner there.
 */
import { useState, useEffect } from "react";
import OCRScanner from "@/components/admin/OCRScanner";
import BookingForm from "@/components/admin/BookingForm";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import type { OcrExtractedData, Unit } from "@/types";
import PageHero from "@/components/admin/PageHero";

// Placeholder booking ID for the scan session; the real booking is created after review
const TEMP_BOOKING_ID = "00000000-0000-0000-0000-000000000000";

function StepHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Heading level={3} accessibilityLevel={2}>
        {title}
      </Heading>
      <Text as="p" color="secondary" display="block" textWrap="pretty">
        {description}
      </Text>
    </div>
  );
}

export default function OCRPage() {
  const [extractedData, setExtractedData] = useState<OcrExtractedData | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [unitsStatus, setUnitsStatus] = useState<"loading" | "error" | "ready">("loading");

  useEffect(() => {
    fetch("/api/units")
      .then((r) => {
        if (!r.ok) throw new Error(`GET /api/units failed: ${r.status}`);
        return r.json();
      })
      .then((data) => {
        setUnits(Array.isArray(data) ? data : []);
        setUnitsStatus(Array.isArray(data) ? "ready" : "error");
      })
      .catch((err) => {
        console.error(err);
        setUnitsStatus("error");
      });
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <PageHero heading="Scan Contracts" leadingText="Scan contracts to auto encode booking details" />

      <div className="flex w-full max-w-[640px] flex-col gap-4">
        <Card>
          <div className="flex flex-col gap-4">
            <StepHeader
              title="Capture contract"
              description="Photograph the signed contract in good light, then scan it to read the booking details."
            />
            <OCRScanner bookingId={TEMP_BOOKING_ID} onExtracted={(data) => setExtractedData(data)} />
          </div>
        </Card>

        {extractedData && (
          <Card>
            <div className="flex flex-col gap-4">
              <StepHeader
                title="Review & confirm"
                description="Review the extracted data below, make any corrections, then save the booking."
              />
              <BookingForm units={units} prefillFromOcr={extractedData} source="ocr" unitsStatus={unitsStatus} />
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
