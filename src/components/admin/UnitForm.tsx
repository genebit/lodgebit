"use client";

// Responsive contract: one 640px column. Sections "Details" and "Pricing & capacity" stack
// their fields on phones; paired fields share a two-column grid from sm up. Actions are
// full-width and stacked on phones, inline from sm up.

import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { TextInput } from "@astryxdesign/core/TextInput";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import AmountInput from "@/components/admin/AmountInput";
import { Selector } from "@astryxdesign/core/Selector";
import { useToast } from "@astryxdesign/core/Toast";
import type { Residence } from "@/types";
import { useSheetPresentation } from "@/lib/sheet-presentation";

const UNIT_TYPE_OPTIONS = ["room", "suite", "cottage", "villa", "other"].map((t) => ({
  value: t,
  label: t.charAt(0).toUpperCase() + t.slice(1),
}));

const unitSchema = z.object({
  residence_id: z.string().uuid("Select a residence"),
  name: z.string().min(1, "Name required"),
  unit_type: z.enum(["room", "suite", "cottage", "villa", "other"]),
  floor_location: z.string().optional(),
  capacity: z.coerce.number().int().min(1).optional(),
  price_per_night: z.coerce.number().min(0).optional(),
  description: z.string().optional(),
  is_available: z.boolean(),
});

type FormData = z.infer<typeof unitSchema>;

interface UnitFormProps {
  residences: Residence[];
  unitId?: string;
  defaultValues?: Partial<FormData>;
}

export default function UnitForm({ residences, unitId, defaultValues }: UnitFormProps) {
  const router = useRouter();
  const showToast = useToast();
  // Bottom sheets only on phones held upright (see src/lib/sheet-presentation.ts).
  const sheetPresentation = useSheetPresentation();
  const isEditing = !!unitId;

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(unitSchema),
    defaultValues: {
      residence_id: "",
      name: "",
      floor_location: "",
      description: "",
      unit_type: "room",
      is_available: true,
      ...defaultValues,
    },
  });

  async function onSubmit(data: FormData) {
    const url = isEditing ? `/api/units/${unitId}` : "/api/units";
    const method = isEditing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const err = await res.json();
      showToast({
        body: typeof err.error === "string" ? err.error : "Failed to save unit",
        type: "error",
      });
      return;
    }

    showToast({ body: isEditing ? "Unit updated" : "Unit created" });
    router.push("/admin/units");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex w-full max-w-[640px] flex-col gap-8">
      <Section variant="transparent" padding={0}>
        <div className="flex flex-col gap-4">
          <Heading level={2}>Details</Heading>
          <Controller
            control={control}
            name="residence_id"
            render={({ field }) => (
              <Selector
                label="Residence"
                isRequired
                width="100%"
                presentation={sheetPresentation}
                placeholder="Select residence…"
                options={residences.map((r) => ({ value: r.id, label: r.name }))}
                value={field.value || undefined}
                onChange={(v) => field.onChange(v ?? "")}
                status={errors.residence_id ? { type: "error", message: errors.residence_id.message } : undefined}
              />
            )}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              control={control}
              name="name"
              render={({ field }) => (
                <TextInput
                  label="Unit Name"
                  isRequired
                  width="100%"
                  placeholder="e.g. Room 1, Garden Suite"
                  value={field.value ?? ""}
                  onChange={(v) => field.onChange(v)}
                  status={errors.name ? { type: "error", message: errors.name.message } : undefined}
                />
              )}
            />

            <Controller
              control={control}
              name="unit_type"
              render={({ field }) => (
                <Selector
                  label="Unit Type"
                  isRequired
                  width="100%"
                  presentation={sheetPresentation}
                  options={UNIT_TYPE_OPTIONS}
                  value={field.value}
                  onChange={(v) => v && field.onChange(v as FormData["unit_type"])}
                />
              )}
            />
          </div>

          <Controller
            control={control}
            name="floor_location"
            render={({ field }) => (
              <TextInput
                label="Floor / Location"
                width="100%"
                placeholder="e.g. Ground Floor, Building B"
                value={field.value ?? ""}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />

          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <TextArea
                label="Description"
                rows={3}
                width="100%"
                value={field.value ?? ""}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />
        </div>
      </Section>

      <Section variant="transparent" padding={0}>
        <div className="flex flex-col gap-4">
          <Heading level={2}>Pricing &amp; capacity</Heading>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              control={control}
              name="capacity"
              render={({ field }) => (
                <NumberInput
                  label="Max Capacity (guests)"
                  isIntegerOnly
                  min={1}
                  width="100%"
                  value={field.value ?? null}
                  onChange={(v) => field.onChange(v)}
                  status={errors.capacity ? { type: "error", message: errors.capacity.message } : undefined}
                />
              )}
            />

            <Controller
              control={control}
              name="price_per_night"
              render={({ field }) => (
                <AmountInput
                  label="Price per Night"
                  value={field.value ?? null}
                  onChange={(v) => field.onChange(v)}
                />
              )}
            />
          </div>

          <Controller
            control={control}
            name="is_available"
            render={({ field }) => (
              <CheckboxInput
                label="Available for booking"
                value={field.value}
                onChange={(checked) => field.onChange(checked)}
              />
            )}
          />
        </div>
      </Section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="submit"
          variant="primary"
          label={isSubmitting ? "Saving…" : isEditing ? "Update Unit" : "Create Unit"}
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
