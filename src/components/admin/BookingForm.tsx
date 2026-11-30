"use client";

// Responsive contract (390 and 1280, no horizontal scroll at 390): a 640px column with a
// three-step Stepper on top (Guest, Stay, Payment), then the active step's titled sections,
// then the action bar (phones: fixed right on top of the tab bar, full width; md+: sticky at
// the bottom of the screen). The bar is one row of large buttons at every width: Back or Cancel on the left, the
// single primary action on the right (Next, then Create Booking; Save on every step when
// editing, with a secondary Next beside it). Field grids are one column on phones and two
// from sm.
// Steps: every step is clickable, so any step can be revisited for editing. Next validates
// only the current step; the final save validates all of them and opens the first step with
// an error. A step shows a check mark only once it passed validation (always when editing).
// Typing a guest name suggests past guests (GuestSuggestions) that fill name, contact and pax
// in one tap. After Create Booking succeeds, BookingCreatedOverlay (a full-screen summary)
// shows before the detail page; Update Booking goes straight to the detail page. Used by /admin/bookings/new, /admin/bookings/[id]/edit and /admin/ocr.
// When the parent loads units in the browser (/admin/ocr), `unitsStatus="loading"` swaps the
// Unit selector for a same-height Skeleton and `"error"` adds an error Banner above it.

import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { useEffect, useMemo, useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { InputGroup } from "@astryxdesign/core/InputGroup";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useToast } from "@astryxdesign/core/Toast";
import { CheckInOutInput } from "@/components/admin/CheckInOutInput";
import AmountInput from "@/components/admin/AmountInput";
import BookingCreatedOverlay, { type CreatedBookingSummary } from "@/components/admin/BookingCreatedOverlay";
import { GuestSuggestions } from "@/components/admin/GuestSuggestions";
import type { GuestSuggestion } from "@/lib/guest-suggestions";
import { OVERLAP_MESSAGE, bookedNights, overlapsBooked, type BookedRange } from "@/lib/booked-dates";
import { Section } from "@astryxdesign/core/Section";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Banner } from "@astryxdesign/core/Banner";
import { Stepper, Step } from "@astryxdesign/core/Stepper";
import { Icon } from "@astryxdesign/core/Icon";
import { ArrowLeft, ArrowRight, Check, Minus, Plus, ScanText, Upload } from "lucide-react";
import type { OcrExtractedData, Unit } from "@/types";
import { useSheetPresentation } from "@/lib/sheet-presentation";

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
  // Empty until typed or calculated (no 0 placeholder value); see the Payment step.
  total_amount: z.number().min(0).nullish(),
  amount_paid: z.number().min(0).nullish(),
  status: z.enum(["pending", "confirmed", "completed", "cancelled"]),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof bookingSchema>;

/** The form's steps, in order, with the fields each one owns (for per-step validation). */
const STEPS: { label: string; fields: (keyof FormData)[] }[] = [
  { label: "Guest", fields: ["unit_id", "guest_name", "guest_contact", "pax"] },
  { label: "Stay", fields: ["check_in", "check_out"] },
  { label: "Payment", fields: ["total_amount", "amount_paid", "status", "notes"] },
];
const LAST_STEP = STEPS.length - 1;

/** Pax stepper bounds. */
const MIN_PAX = 1;
const MAX_PAX = 99;

const php = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

/** "₱1,000" or "₱1,000.50": pesos without trailing ".00". */
function formatPesoShort(value: number): string {
  return `₱${value.toLocaleString("en-PH", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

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
  // Bottom sheets only on phones held upright (see src/lib/sheet-presentation.ts).
  const sheetPresentation = useSheetPresentation();
  const isEditing = !!bookingId;

  const [ocrSource, setOcrSource] = useState<"manual" | "ocr">(source);
  const [scanning, setScanning] = useState(false);
  const [scanPreview, setScanPreview] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  // Set once Create Booking succeeds: the summary overlay shows before the detail page.
  const [created, setCreated] = useState<CreatedBookingSummary | null>(null);
  // Steps that passed validation. Only these get a check mark: jumping ahead must not mark
  // the skipped steps as done. An existing booking starts with every step complete.
  const [completed, setCompleted] = useState<ReadonlySet<number>>(
    () => new Set(isEditing ? STEPS.map((_, i) => i) : []),
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const shouldFocusPanel = useRef(false);

  const {
    control,
    handleSubmit,
    setValue,
    trigger,
    setError,
    reset,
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
      total_amount: null,
      amount_paid: null,
      ...defaultValues,
      ...(prefillFromOcr && {
        guest_name: prefillFromOcr.guest_name ?? "",
        guest_contact: prefillFromOcr.guest_contact ?? "",
        check_in: prefillFromOcr.check_in ?? "",
        check_out: prefillFromOcr.check_out ?? "",
        pax: prefillFromOcr.pax ?? 1,
        total_amount: prefillFromOcr.total_amount ?? null,
        notes: prefillFromOcr.notes ?? "",
      }),
    },
  });

  const checkIn = watch("check_in") ?? "";
  const checkOut = watch("check_out") ?? "";
  const guestName = watch("guest_name") ?? "";
  const guestContact = watch("guest_contact") ?? "";
  const unitId = watch("unit_id") ?? "";

  // The selected unit's other live stays (not cancelled, not this booking), so the Stay step
  // can disable booked days. Fetched per unit; "loading" until the answer for this unit lands.
  const [booked, setBooked] = useState<{ unitId: string; ok: boolean; ranges: BookedRange[] } | null>(null);
  useEffect(() => {
    if (!unitId) return;
    const controller = new AbortController();
    fetch(`/api/bookings?unit_id=${encodeURIComponent(unitId)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows = (await res.json()) as {
          id: string;
          guest_name: string;
          status: string;
          check_in: string;
          check_out: string;
        }[];
        const ranges = rows
          .filter((b) => b.status !== "cancelled" && b.id !== bookingId)
          .map((b) => ({
            start: b.check_in.slice(0, 10),
            end: b.check_out.slice(0, 10),
            guest: b.guest_name,
            status: b.status,
          }));
        setBooked({ unitId, ok: true, ranges });
      })
      .catch(() => {
        if (!controller.signal.aborted) setBooked({ unitId, ok: false, ranges: [] });
      });
    return () => controller.abort();
  }, [unitId, bookingId]);
  const bookedForUnit = unitId && booked?.unitId === unitId ? booked : null;
  const bookedStatus = !unitId ? "none" : !bookedForUnit ? "loading" : bookedForUnit.ok ? "ready" : "error";
  const unitNights = useMemo(() => bookedNights(bookedForUnit?.ranges ?? []), [bookedForUnit]);
  const stayOverlaps = overlapsBooked(checkIn.slice(0, 10), checkOut.slice(0, 10), unitNights);

  // Total amount = the unit's nightly rate x nights, filled in automatically ("auto") until the
  // admin types their own total ("manual"). An existing booking or a scanned contract keeps
  // its own total. Clearing the field goes back to the calculated amount.
  const nightlyRate = units.find((u) => u.id === unitId)?.price_per_night ?? null;
  const stayNights =
    checkIn && checkOut
      ? Math.round((Date.parse(checkOut.slice(0, 10)) - Date.parse(checkIn.slice(0, 10))) / 86_400_000)
      : 0;
  const calculatedTotal = nightlyRate != null && stayNights > 0 ? Number(nightlyRate) * stayNights : null;
  const [totalMode, setTotalMode] = useState<"auto" | "manual">(() =>
    isEditing || prefillFromOcr?.total_amount != null ? "manual" : "auto",
  );
  useEffect(() => {
    if (totalMode === "auto") setValue("total_amount", calculatedTotal, { shouldValidate: true });
  }, [totalMode, calculatedTotal, setValue]);
  const totalAmount = watch("total_amount");
  const balance = (Number(watch("total_amount")) || 0) - (Number(watch("amount_paid")) || 0);

  const isLastStep = step === LAST_STEP;
  // When editing, any step can be saved directly; a new booking walks to the last step first.
  const canSave = isLastStep || isEditing;

  // Move focus (and scroll) to the new step's content after a step change, so keyboard and
  // screen reader users land on it and phone users are not left at the bottom of the page.
  useEffect(() => {
    if (!shouldFocusPanel.current) return;
    shouldFocusPanel.current = false;
    panelRef.current?.focus();
    panelRef.current?.scrollIntoView({ block: "nearest" });
  }, [step]);

  /** Fills the guest fields from a past guest picked in GuestSuggestions. */
  function applyPastGuest(guest: GuestSuggestion) {
    setValue("guest_name", guest.name, { shouldValidate: true });
    if (guest.contact) setValue("guest_contact", guest.contact, { shouldValidate: true });
    if (guest.pax) setValue("pax", guest.pax, { shouldValidate: true });
    showToast({ body: `Filled in from ${guest.name}'s last booking` });
  }

  function goTo(index: number) {
    shouldFocusPanel.current = true;
    setStep(index);
  }

  async function goNext() {
    if (!(await trigger(STEPS[step].fields))) return;
    if (step === 1 && stayOverlaps) {
      setError("check_in", { type: "overlap", message: OVERLAP_MESSAGE });
      return;
    }
    setCompleted((prev) => new Set(prev).add(step));
    goTo(step + 1);
  }

  /** On a failed save, open the first step that has an error. */
  function onInvalid(fieldErrors: FieldErrors<FormData>) {
    const first = STEPS.findIndex((s) => s.fields.some((f) => fieldErrors[f]));
    if (first !== -1 && first !== step) goTo(first);
  }

  function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (!canSave) {
      // Enter or the primary button before the last step means "Next".
      e.preventDefault();
      void goNext();
      return;
    }
    return handleSubmit(onSubmit, onInvalid)(e);
  }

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
      if (extractedData.total_amount) {
        setTotalMode("manual");
        setValue("total_amount", extractedData.total_amount);
      }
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
    if (stayOverlaps) {
      setError("check_in", { type: "overlap", message: OVERLAP_MESSAGE });
      goTo(1);
      return;
    }
    const url = isEditing ? `/api/bookings/${bookingId}` : "/api/bookings";
    const method = isEditing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, amount_paid: data.amount_paid ?? 0, source: ocrSource }),
    });

    if (!res.ok) {
      const err = await res.json();
      const message = errorMessage(err.error, "Failed to save booking");
      showToast({ body: message, type: "error" });
      // 409: the server found an overlapping stay (booked since this page loaded).
      if (res.status === 409) {
        setError("check_in", { type: "overlap", message });
        goTo(1);
      }
      return;
    }

    const saved = await res.json();
    if (isEditing) {
      showToast({ body: "Booking updated" });
      router.push(`/admin/bookings/${saved.id}`);
      router.refresh();
      return;
    }
    // New booking: show the summary first; View booking then opens its detail page.
    router.prefetch(`/admin/bookings/${saved.id}`);
    setCreated({
      id: saved.id,
      guestName: data.guest_name,
      unitId: data.unit_id,
      unitName: units.find((u) => u.id === data.unit_id)?.name ?? null,
      checkIn: data.check_in,
      checkOut: data.check_out,
      pax: data.pax,
      totalAmount: Number(data.total_amount) || 0,
      status: data.status,
    });
  }

  function viewCreatedBooking() {
    if (!created) return;
    router.push(`/admin/bookings/${created.id}`);
    router.refresh();
  }

  /** "New booking" from the summary: a blank form on step 1, scrolled to the top. */
  function startNewBooking() {
    reset();
    setTotalMode(prefillFromOcr?.total_amount != null ? "manual" : "auto");
    setCompleted(new Set());
    setStep(0);
    setScanPreview(null);
    setMissingFields([]);
    setOcrSource(source);
    setCreated(null);
    window.scrollTo({ top: 0 });
  }

  return (
    <>
    {created && (
      <BookingCreatedOverlay booking={created} onViewBooking={viewCreatedBooking} onNewBooking={startNewBooking} />
    )}
    <form onSubmit={handleFormSubmit} className="flex w-full max-w-[640px] flex-col gap-8" noValidate>
      <Stepper activeStep={step} onStepClick={goTo} label="Booking steps">
        {STEPS.map((s, i) => (
          <Step
            key={s.label}
            step={i}
            label={s.label}
            indicator={i === step || completed.has(i) ? "auto" : "number"}
            status={s.fields.some((f) => errors[f]) ? "error" : undefined}
          />
        ))}
      </Stepper>

      <div
        // Keyed by step so each step's content eases in rather than snapping into place.
        key={step}
        ref={panelRef}
        tabIndex={-1}
        aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step].label}`}
        className="ui-enter flex scroll-mt-24 flex-col gap-8 outline-none"
      >
        {step === 0 && (
          <>
            <FormSection title="Contract scan" description="Optional. Upload a photo of the contract to fill in every step.">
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
                  <div className="ui-fade max-w-xs overflow-hidden rounded-md border border-border bg-muted">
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
                  <div className="ui-enter">
                    <Banner
                      status="warning"
                      title={`Could not extract: ${missingFields.join(", ")}`}
                      description="Please fill in manually."
                    />
                  </div>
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
                          presentation={sheetPresentation}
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

                {/* The name and its past-guest suggestions share a column, so the list sits right
                    under the field (and above the phone keyboard) and tab order follows it. */}
                <div className="flex flex-col gap-3">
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
                  <GuestSuggestions name={guestName} contact={guestContact} onPick={applyPastGuest} />
                </div>

                <Controller
                  control={control}
                  name="guest_contact"
                  render={({ field }) => (
                    <TextInput
                      label="Contact Number"
                      type="tel"
                      inputMode="tel"
                      autoComplete="off"
                      width="100%"
                      value={field.value ?? ""}
                      onChange={(v) => field.onChange(v)}
                    />
                  )}
                />

                <Controller
                  control={control}
                  name="pax"
                  render={({ field }) => {
                    // Pax stepper: − and + buttons on either side of the number (44px touch
                    // targets, always visible, unlike NumberInput's own fine-pointer steppers).
                    const pax = Number(field.value) || 0;
                    const setPax = (next: number) =>
                      field.onChange(Math.min(MAX_PAX, Math.max(MIN_PAX, next)));
                    return (
                      <InputGroup
                        label="Number of Guests (Pax)"
                        isRequired
                        status={errors.pax ? { type: "error", message: errors.pax.message } : undefined}
                      >
                        <Button
                          type="button"
                          label="Remove a guest"
                          isIconOnly
                          icon={<Minus className="h-4 w-4" />}
                          onClick={() => setPax(pax - 1)}
                          isDisabled={pax <= MIN_PAX}
                        />
                        <NumberInput
                          label="Number of Guests (Pax)"
                          isLabelHidden
                          isIntegerOnly
                          min={MIN_PAX}
                          max={MAX_PAX}
                          isWheelEnabled={false}
                          controlClassName="[&_input]:text-center"
                          value={field.value ?? null}
                          onChange={(v) => field.onChange(v)}
                        />
                        <Button
                          type="button"
                          label="Add a guest"
                          isIconOnly
                          icon={<Plus className="h-4 w-4" />}
                          onClick={() => setPax(pax + 1)}
                          isDisabled={pax >= MAX_PAX}
                        />
                      </InputGroup>
                    );
                  }}
                />
              </div>
            </FormSection>
          </>
        )}

        {step === 1 && (
          <>
            <FormSection title="Stay" description="Pick the check-in day, then the check-out day.">
              <CheckInOutInput
                checkIn={checkIn}
                checkOut={checkOut}
                onChangeCheckIn={(v) => setValue("check_in", v, { shouldValidate: true })}
                onChangeCheckOut={(v) => setValue("check_out", v, { shouldValidate: true })}
                error={errors.check_in?.message ?? errors.check_out?.message}
                bookedNights={unitNights}
                bookedStays={bookedForUnit?.ranges}
                bookedStatus={bookedStatus}
              />
            </FormSection>
          </>
        )}

        {step === 2 && (
          <>
            <FormSection title="Payment & status">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Controller
                    control={control}
                    name="total_amount"
                    render={({ field }) => (
                      <AmountInput
                        label="Total Amount"
                        description={
                          totalMode === "auto" && calculatedTotal != null && nightlyRate != null
                            ? `${formatPesoShort(Number(nightlyRate))} × ${stayNights} ${stayNights === 1 ? "night" : "nights"}, from the unit's nightly rate`
                            : undefined
                        }
                        value={field.value ?? null}
                        onChange={(v) => {
                          // Typing sets your own total; clearing it goes back to the calculation.
                          setTotalMode(v == null ? "auto" : "manual");
                          field.onChange(v);
                        }}
                      />
                    )}
                  />
                  {totalMode === "manual" && calculatedTotal != null && totalAmount !== calculatedTotal && (
                    <div className="ui-enter flex flex-wrap items-center gap-x-2">
                      <Text size="sm" color="secondary">
                        Calculated: {formatPesoShort(calculatedTotal)}
                      </Text>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        label="Use calculated"
                        onClick={() => setTotalMode("auto")}
                      />
                    </div>
                  )}
                </div>

                <Controller
                  control={control}
                  name="amount_paid"
                  render={({ field }) => (
                    <AmountInput
                      label="Amount Paid"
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
                      presentation={sheetPresentation}
                      options={STATUS_OPTIONS}
                      value={field.value}
                      onChange={(v) => v && field.onChange(v as FormData["status"])}
                    />
                  )}
                />

                <div className="flex flex-col justify-end gap-0.5 sm:pb-2" aria-live="polite">
                  <Text size="sm" color="secondary">
                    Balance
                  </Text>
                  <Text weight="semibold">{php.format(balance)}</Text>
                </div>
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
          </>
        )}
      </div>

      {/* Action bar, always in reach past the tall calendar. Phones (<md): fixed right on top
          of the tab bar (bottom = --phone-tab-bar-height, the tab bar's own height including the
          home-indicator inset), the same way the fixed tab bar is placed; a sticky bar was
          measured from a different edge on iOS and left a gap where content showed through. The
          spacer keeps the last fields clear of it. md+: sticky at the bottom of the screen. Left: the way back (Cancel on the first
          step, Back after it). Right: the one primary action (Next for a new booking until its
          last step, then Create Booking; Save on every step when editing, with Next as a
          secondary beside it). Before the last step of a new booking, Next is the submit button,
          so Enter in a field also means Next. */}
      <div aria-hidden className="h-16 md:hidden" />
      <div className="fixed inset-x-0 bottom-[var(--phone-tab-bar-height)] z-30 border-t border-border bg-[var(--color-background-surface)] px-4 py-3 md:sticky md:inset-x-auto md:bottom-0 md:z-10 md:px-0">
        <div className="flex items-center gap-2">
          {step > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              label="Back"
              icon={<ArrowLeft className="h-5 w-5" />}
              onClick={() => goTo(step - 1)}
              isDisabled={isSubmitting}
            />
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              label="Cancel"
              onClick={() => router.back()}
              isDisabled={isSubmitting}
            />
          )}

          <div className="ml-auto flex items-center gap-2">
            {isEditing && !isLastStep && (
              <Button
                type="button"
                variant="secondary"
                size="lg"
                label="Next"
                endContent={<Icon icon={ArrowRight} />}
                onClick={goNext}
                isDisabled={isSubmitting}
              />
            )}
            {canSave ? (
              <Button
                key="save"
                type="submit"
                variant="primary"
                size="lg"
                label={isSubmitting ? "Saving…" : isEditing ? "Save" : "Create Booking"}
                icon={<Check className="h-5 w-5" />}
                isLoading={isSubmitting}
                className="shrink-0"
              />
            ) : (
              <Button
                key="next"
                type="submit"
                variant="primary"
                size="lg"
                label="Next"
                endContent={<Icon icon={ArrowRight} />}
                className="shrink-0"
              />
            )}
          </div>
        </div>
      </div>
    </form>
    </>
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
