"use client";

// Responsive contract (390 and 1280, no horizontal scroll at 390): one 640px column of
// titled Sections (Contract scan, Guest, Stay, Payment & status, Notes). Field grids are one
// column on phones and two from sm. Actions sit at the end: full-width and stacked on phones,
// inline from sm. Used by /admin/bookings/new, /admin/bookings/[id]/edit and /admin/ocr.
// When the parent loads units in the browser (/admin/ocr), `unitsStatus="loading"` swaps the
// Unit selector for a same-height Skeleton and `"error"` adds an error Banner above it.

import { Controller, useForm } from "react-hook-form";
import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { CheckInOutInput } from "@/components/admin/CheckInOutInput";
import { Section } from "@astryxdesign/core/Section";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Banner } from "@astryxdesign/core/Banner";
import { ScanText, Upload } from "lucide-react";
import type { OcrExtractedData, Unit } from "@/types";

const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

function errorMessage(err: unknown, fallback: string): string {
  return typeof err === "string" ? err : fallback;
}

const bookingSchema = z.object({
  unit_id: z.string().uuid("Select a unit"),
  guest_name: z.string().min(2, "Name must be at least 2 characters"),
  guest_contact: z.string().optional(),
  pax: z.coerce.number().int().min(1, "At least 1 person"),
  check_in: z.string().min(1, "Check-in date required"),
  check_out: z.string().min(1, "Check-out date required"),
  total_amount: z.coerce.number().min(0),
  amount_paid: z.coerce.number().min(0),
  status: z.enum(["pending", "confirmed", "completed", "cancelled"]),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof bookingSchema>;

interface BookingFormProps {
  units: Unit[];
  bookingId?: string;
  defaultValues?: Partial<FormData>;
  prefillFromOcr?: OcrExtractedData;
  source?: "manual" | "ocr";
  /** Status of a client-side units fetch done by the parent; omit when units come from the server. */
  unitsStatus?: "loading" | "error" | "ready";
}

export default function BookingForm({
  units,
  bookingId,
  defaultValues,
  prefillFromOcr,
  source = "manual",
  unitsStatus = "ready",
}: BookingFormProps) {
  const router = useRouter();
  const showToast = useToast();
  const isEditing = !!bookingId;

  const [ocrSource, setOcrSource] = useState<"manual" | "ocr">(source);
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      unit_id: "",
      guest_name: "",
      guest_contact: "",
      check_in: "",
      check_out: "",
      notes: "",
      status: "pending",
      pax: 1,
      total_amount: 0,
      amount_paid: 0,
      ...defaultValues,
      ...(prefillFromOcr && {
        guest_name: prefillFromOcr.guest_name ?? "",
        guest_contact: prefillFromOcr.guest_contact ?? "",
        check_in: prefillFromOcr.check_in ?? "",
        check_out: prefillFromOcr.check_out ?? "",
        pax: prefillFromOcr.pax ?? 1,
        total_amount: prefillFromOcr.total_amount ?? 0,
        notes: prefillFromOcr.notes ?? "",
      }),
    },
  });

  const checkIn = watch("check_in") ?? "";
  const checkOut = watch("check_out") ?? "";

  function handleContractFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanPreview(URL.createObjectURL(file));
  }

  async function handleScanContract() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      showToast({ body: "Please select a contract image first", type: "error" });
      return;
    }

    setScanning(true);
    setMissingFields([]);
    try {
      const formData = new FormData();
      formData.append("image", file);
      if (bookingId) formData.append("booking_id", bookingId);

      const res = await fetch("/api/ocr", { method: "POST", body: formData });
      if (!res.ok) {
        const err = await res.json();
        showToast({ body: errorMessage(err.error, "OCR failed"), type: "error" });
        return;
      }

      const { extractedData } = (await res.json()) as { extractedData: OcrExtractedData };

      const missing: string[] = [];
      if (extractedData.guest_name) setValue("guest_name", extractedData.guest_name);
      else missing.push("Guest Name");

      if (extractedData.guest_contact) setValue("guest_contact", extractedData.guest_contact);
      else missing.push("Contact Number");

      if (extractedData.check_in)
        setValue(
          "check_in",
          extractedData.check_in.includes("T") ? extractedData.check_in : `${extractedData.check_in}T14:00`,
        );
      else missing.push("Check-in Date");

      if (extractedData.check_out)
        setValue(
          "check_out",
          extractedData.check_out.includes("T") ? extractedData.check_out : `${extractedData.check_out}T12:00`,
        );
      else missing.push("Check-out Date");

      if (extractedData.pax) setValue("pax", extractedData.pax);
      if (extractedData.total_amount) setValue("total_amount", extractedData.total_amount);
      if (extractedData.notes) setValue("notes", extractedData.notes);

      setOcrSource("ocr");
      setMissingFields(missing);
      showToast({
        body: missing.length > 0 ? "Contract scanned: some fields need manual entry" : "Contract scanned successfully",
      });
    } catch {
      showToast({ body: "OCR processing failed", type: "error" });
    } finally {
      setScanning(false);
    }
  }

  async function onSubmit(data: FormData) {
    const url = isEditing ? `/api/bookings/${bookingId}` : "/api/bookings";
    const method = isEditing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, source: ocrSource }),
    });

    if (!res.ok) {
      const err = await res.json();
      showToast({ body: errorMessage(err.error, "Failed to save booking"), type: "error" });
      return;
    }

    const saved = await res.json();
    showToast({ body: isEditing ? "Booking updated" : "Booking created" });
    router.push(`/admin/bookings/${saved.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex w-full max-w-[640px] flex-col gap-8">
      <FormSection title="Contract scan" description="Optional. Upload a photo of the contract to auto-fill the fields below.">
        <div className="flex flex-col gap-3 rounded-lg border-2 border-dashed border-border p-4">
          <input
            id="contract_file"
            ref={fileRef}
            type="file"
            accept="image/*"
            capture="environment"
            aria-label="Contract photo"
            onChange={handleContractFileChange}
            className="sr-only"
            tabIndex={-1}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              label={scanPreview ? "Change file" : "Upload contract photo"}
              icon={<Upload className="h-4 w-4" />}
              onClick={() => fileRef.current?.click()}
            />
            {scanPreview && (
              <Button
                type="button"
                variant="primary"
                label={scanning ? "Scanning…" : "Extract Data"}
                icon={<ScanText className="h-4 w-4" />}
                onClick={handleScanContract}
                isLoading={scanning}
              />
            )}
          </div>

          {scanPreview && (
            <div className="max-w-xs overflow-hidden rounded-md border border-border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={scanPreview} alt="Contract preview" className="max-h-40 w-full object-contain" />
            </div>
          )}

          {scanning && (
            <div className="flex flex-col gap-1.5">
              <Skeleton height={12} width="75%" />
              <Skeleton height={12} width="50%" index={1} />
              <Skeleton height={12} width="66%" index={2} />
            </div>
          )}

          {missingFields.length > 0 && (
            <Banner
              status="warning"
              title={`Could not extract: ${missingFields.join(", ")}`}
              description="Please fill in manually."
            />
          )}
        </div>
      </FormSection>

      <FormSection title="Guest">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-3 sm:col-span-2">
            {unitsStatus === "error" && (
              <Banner
                status="error"
                title="Could not load units"
                description="Reload the page to try again. You need a unit to save this booking."
              />
            )}
            {unitsStatus === "loading" ? (
              <div className="flex flex-col gap-2" role="status" aria-busy="true" aria-label="Loading units">
                <Skeleton width={56} height={16} />
                <Skeleton height={36} index={1} />
              </div>
            ) : (
              <Controller
                control={control}
                name="unit_id"
                render={({ field }) => (
                  <Selector
                    label="Unit"
                    isRequired
                    width="100%"
                    presentation="adaptive"
                    placeholder="Select unit…"
                    options={units.map((unit) => ({ value: unit.id, label: unit.name }))}
                    value={field.value || undefined}
                    onChange={(v) => field.onChange(v ?? "")}
                    status={errors.unit_id ? { type: "error", message: errors.unit_id.message } : undefined}
                  />
                )}
              />
            )}
          </div>

          <Controller
            control={control}
            name="guest_name"
            render={({ field }) => (
              <TextInput
                label="Guest Name"
                isRequired
                width="100%"
                autoComplete="off"
                autoCapitalize="words"
                value={field.value ?? ""}
                onChange={(v) => field.onChange(v)}
                status={errors.guest_name ? { type: "error", message: errors.guest_name.message } : undefined}
              />
            )}
          />

          <Controller
            control={control}
            name="guest_contact"
            render={({ field }) => (
              <TextInput
                label="Contact Number"
                type="tel"
                inputMode="tel"
                width="100%"
                value={field.value ?? ""}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />

          <Controller
            control={control}
            name="pax"
            render={({ field }) => (
              <NumberInput
                label="Number of Guests (Pax)"
                isRequired
                isIntegerOnly
                min={1}
                width="100%"
                value={field.value ?? null}
                onChange={(v) => field.onChange(v)}
                status={errors.pax ? { type: "error", message: errors.pax.message } : undefined}
              />
            )}
          />
        </div>
      </FormSection>

      <FormSection title="Stay">
        <CheckInOutInput
          checkIn={checkIn}
          checkOut={checkOut}
          onChangeCheckIn={(v) => setValue("check_in", v, { shouldValidate: true })}
          onChangeCheckOut={(v) => setValue("check_out", v, { shouldValidate: true })}
          error={errors.check_in?.message ?? errors.check_out?.message}
        />
      </FormSection>

      <FormSection title="Payment & status">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            control={control}
            name="total_amount"
            render={({ field }) => (
              <NumberInput
                label="Total Amount (PHP)"
                min={0}
                step={0.01}
                width="100%"
                value={field.value ?? null}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />

          <Controller
            control={control}
            name="amount_paid"
            render={({ field }) => (
              <NumberInput
                label="Amount Paid (PHP)"
                min={0}
                step={0.01}
                width="100%"
                value={field.value ?? null}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />

          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Selector
                label="Status"
                isRequired
                width="100%"
                presentation="adaptive"
                options={STATUS_OPTIONS}
                value={field.value}
                onChange={(v) => v && field.onChange(v as FormData["status"])}
              />
            )}
          />
        </div>
      </FormSection>

      <FormSection title="Notes">
        <Controller
          control={control}
          name="notes"
          render={({ field }) => (
            <TextArea
              label="Notes"
              isLabelHidden
              rows={3}
              width="100%"
              value={field.value ?? ""}
              onChange={(v) => field.onChange(v)}
            />
          )}
        />
      </FormSection>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="submit"
          variant="primary"
          label={isSubmitting ? "Saving…" : isEditing ? "Update Booking" : "Create Booking"}
          isLoading={isSubmitting}
          className="w-full sm:w-auto"
        />
        <Button
          type="button"
          variant="secondary"
          label="Cancel"
          onClick={() => router.back()}
          className="w-full sm:w-auto"
        />
      </div>
    </form>
  );
}

/** One titled group of form fields. */
function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Section variant="transparent" padding={0}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={3} accessibilityLevel={2}>
            {title}
          </Heading>
          {description && (
            <Text color="secondary" display="block" textWrap="pretty">
              {description}
            </Text>
          )}
        </div>
        {children}
      </div>
    </Section>
  );
}
