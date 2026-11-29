"use client";

// Responsive contract: one 640px column of Sections (Details, Public page, Location,
// Facebook), fields stacked full width at every size. The map height grows from phones to
// sm+. Actions are full-width and stacked on phones, inline from sm up. The map chunk loads
// client-only, so a same-size Skeleton holds its place. After an edit saves, router.refresh()
// runs in a transition and the Update button stays loading until the page data is reloaded.

import { useRef, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { InputGroup, InputGroupText } from "@astryxdesign/core/InputGroup";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TextArea } from "@astryxdesign/core/TextArea";
import { useToast } from "@astryxdesign/core/Toast";

const MapPicker = dynamic(() => import("@/components/admin/MapPicker"), {
  ssr: false,
  // Same footprint as MapPicker (map h-64 / sm:h-80 plus its hint line) so nothing jumps.
  loading: () => (
    <div className="flex flex-col gap-2" role="status" aria-busy="true" aria-label="Loading map">
      <div className="h-64 w-full sm:h-80">
        <Skeleton />
      </div>
      <Skeleton width="60%" height={14} index={1} />
    </div>
  ),
});

function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

const residenceSchema = z.object({
  name: z.string().min(1, "Name required"),
  slug: z
    .string()
    .regex(/^[a-z0-9-]*$/, "Slug must be lowercase letters, numbers and hyphens")
    .optional(),
  description: z.string().optional(),
  address: z.string().optional(),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  facebook_page_id: z.string().optional(),
  meta_page_access_token: z.string().optional(),
});

type FormData = z.infer<typeof residenceSchema>;

interface ResidenceFormProps {
  residenceId?: string;
  defaultValues?: Partial<FormData & { slug?: string | null }>;
}

export default function ResidenceForm({ residenceId, defaultValues }: ResidenceFormProps) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const showToast = useToast();
  const isEditing = !!residenceId;
  // The slug follows the name until the admin edits the slug by hand.
  const slugEditedByHand = useRef(!!defaultValues?.slug);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(residenceSchema),
    defaultValues: {
      name: "",
      description: "",
      address: "",
      facebook_page_id: "",
      meta_page_access_token: "",
      ...defaultValues,
      slug: defaultValues?.slug ?? "",
    },
  });

  function handleNameChange(name: string) {
    if (!slugEditedByHand.current) {
      setValue("slug", slugify(name), { shouldValidate: true });
    }
  }

  async function onSubmit(data: FormData) {
    const url = isEditing ? `/api/residences/${residenceId}` : "/api/residences";
    const method = isEditing ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, slug: data.slug || null }),
    });

    if (!res.ok) {
      const err = await res.json();
      showToast({
        body: typeof err.error === "string" ? err.error : "Failed to save residence",
        type: "error",
      });
      return;
    }

    showToast({ body: isEditing ? "Residence updated" : "Residence created" });
    if (isEditing) {
      startRefresh(() => router.refresh());
    } else {
      router.push("/admin/residences");
    }
  }

  const latitude = watch("latitude");
  const longitude = watch("longitude");

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex w-full max-w-[640px] flex-col gap-8">
      <Section variant="transparent" padding={0}>
        <div className="flex flex-col gap-4">
          <Heading level={2}>Details</Heading>
          <Controller
            control={control}
            name="name"
            render={({ field }) => (
              <TextInput
                label="Residence Name"
                isRequired
                width="100%"
                autoCapitalize="words"
                value={field.value ?? ""}
                onChange={(v) => {
                  field.onChange(v);
                  handleNameChange(v);
                }}
                status={errors.name ? { type: "error", message: errors.name.message } : undefined}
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
          <Heading level={2}>Public page</Heading>
          <Controller
            control={control}
            name="slug"
            render={({ field }) => (
              <InputGroup
                label="Public URL Slug"
                description="Auto-generated from name. This becomes the public page URL."
                status={errors.slug ? { type: "error", message: errors.slug.message } : undefined}
              >
                <InputGroupText>/r/</InputGroupText>
                <TextInput
                  label="Slug"
                  isLabelHidden
                  width="100%"
                  placeholder="my-residence"
                  autoCapitalize="none"
                  hasAutoCorrect={false}
                  value={field.value ?? ""}
                  onChange={(v) => {
                    slugEditedByHand.current = v.length > 0;
                    setValue("slug", slugify(v), { shouldValidate: true });
                  }}
                />
              </InputGroup>
            )}
          />
        </div>
      </Section>

      <Section variant="transparent" padding={0}>
        <div className="flex flex-col gap-4">
          <Heading level={2}>Location</Heading>
          <Controller
            control={control}
            name="address"
            render={({ field }) => (
              <TextInput
                label="Address"
                width="100%"
                autoComplete="street-address"
                value={field.value ?? ""}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />

          <div className="flex flex-col gap-1.5">
            <Text weight="medium" display="block">
              Map pin
            </Text>
            <MapPicker
              lat={latitude}
              lng={longitude}
              onChange={({ lat, lng }) => {
                setValue("latitude", lat, { shouldValidate: true });
                setValue("longitude", lng, { shouldValidate: true });
              }}
            />
            {(latitude || longitude) && (
              <Text type="supporting" color="secondary" hasTabularNumbers display="block">
                {latitude?.toFixed(6)}, {longitude?.toFixed(6)}
              </Text>
            )}
          </div>
        </div>
      </Section>

      <Section variant="transparent" padding={0}>
        <div className="flex flex-col gap-4">
          <Heading level={2}>Facebook</Heading>
          <Controller
            control={control}
            name="facebook_page_id"
            render={({ field }) => (
              <TextInput
                label="Facebook Page ID"
                width="100%"
                inputMode="numeric"
                placeholder="Meta Page ID for auto-posting"
                description="Found in your Facebook Page settings. Required for auto-posting."
                value={field.value ?? ""}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />

          <Controller
            control={control}
            name="meta_page_access_token"
            render={({ field }) => (
              <TextInput
                label="Meta Page Access Token"
                type="password"
                width="100%"
                autoComplete="off"
                placeholder="Long-lived Page Access Token"
                description="Long-lived token from Meta for Developers: Tools > Access Token Debugger. Required for Facebook auto-posting."
                value={field.value ?? ""}
                onChange={(v) => field.onChange(v)}
              />
            )}
          />
        </div>
      </Section>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="submit"
          variant="primary"
          label={isSubmitting || isRefreshing ? "Saving…" : isEditing ? "Update Residence" : "Create Residence"}
          isLoading={isSubmitting || isRefreshing}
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
