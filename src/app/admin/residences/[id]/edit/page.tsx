// Responsive contract: PageHero ("Edit residence" + name, Back action wraps under the title on
// phones), then one 640px column: the ResidenceForm sections, then the Cover image, Amenities
// and Inclusions sections. Everything stacks on phones; only widths change at sm+.
import type { Metadata } from "next";
import type { Residence, ResidenceAmenity, ResidenceInclusion } from "@/types";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { ArrowLeft } from "lucide-react";
import PageHero from "@/components/admin/PageHero";
import ResidenceForm from "@/components/admin/ResidenceForm";
import ResidenceCoverUpload from "@/components/admin/ResidenceCoverUpload";
import AmenitiesManager from "@/components/admin/AmenitiesManager";
import InclusionsManager from "@/components/admin/InclusionsManager";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Edit Residence" };

export default async function EditResidencePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [residenceRes, amenitiesRes, inclusionsRes] = await Promise.all([
    supabase.from("residences").select("*").eq("id", id).single(),
    supabase.from("residence_amenities").select("*").eq("residence_id", id).order("name"),
    supabase.from("residence_inclusions").select("*").eq("residence_id", id),
  ]);

  const residence = residenceRes.data as Residence | null;
  const amenities = (amenitiesRes.data ?? []) as ResidenceAmenity[];
  const inclusions = (inclusionsRes.data ?? []) as ResidenceInclusion[];

  if (!residence) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        heading="Edit residence"
        leadingText={residence.name}
        actions={
          <Button href="/admin/residences" variant="ghost" label="Back" icon={<ArrowLeft className="h-4 w-4" />} />
        }
      />

      <ResidenceForm
        residenceId={id}
        defaultValues={{
          name: residence.name,
          slug: residence.slug ?? "",
          description: residence.description ?? undefined,
          address: residence.address ?? undefined,
          latitude: residence.latitude ?? undefined,
          longitude: residence.longitude ?? undefined,
          facebook_page_id: residence.facebook_page_id ?? undefined,
          meta_page_access_token: residence.meta_page_access_token ?? undefined,
        }}
      />

      <Divider className="max-w-[640px]" />

      <div className="flex w-full max-w-[640px] flex-col gap-8">
        <EditSection
          heading="Cover image"
          description="This photo is shown as the hero background on the public page."
        >
          <ResidenceCoverUpload residenceId={id} currentCoverUrl={residence.cover_image_url ?? null} />
        </EditSection>

        <EditSection heading="Amenities" description="Facilities and features available at this residence.">
          <AmenitiesManager residenceId={id} initialAmenities={amenities} />
        </EditSection>

        <EditSection
          heading="Inclusions"
          description="What's included with every stay (e.g. free parking, bedsheets)."
        >
          <InclusionsManager residenceId={id} initialInclusions={inclusions} />
        </EditSection>
      </div>
    </div>
  );
}

function EditSection({
  heading,
  description,
  children,
}: {
  heading: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Section variant="transparent" padding={0}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Heading level={2}>{heading}</Heading>
          <Text as="p" color="secondary" display="block" textWrap="pretty">
            {description}
          </Text>
        </div>
        {children}
      </div>
    </Section>
  );
}
