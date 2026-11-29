// Responsive contract: PageHero ("Edit unit" + unit name, Back action wraps under the title on
// phones), the 640px UnitForm column, then the Photos section whose thumbnail grid reflows
// (min 140px per tile) with cover/delete controls always visible on touch.
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import UnitForm from "@/components/admin/UnitForm";
import UnitImageManager from "@/components/admin/UnitImageManager";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { ArrowLeft } from "lucide-react";
import PageHero from "@/components/admin/PageHero";
import type { Unit, Residence, UnitImage } from "@/types";

export const metadata: Metadata = { title: "Edit Unit" };

export default async function EditUnitPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [unitRes, residencesRes, imagesRes] = await Promise.all([
    supabase.from("units").select("*").eq("id", id).single(),
    supabase.from("residences").select("id, name").order("name"),
    supabase.from("unit_images").select("*").eq("unit_id", id)
      .order("sort_order", { ascending: true })
      .order("uploaded_at", { ascending: true }),
  ]);

  const unit = unitRes.data as Unit | null;
  const residences = (residencesRes.data ?? []) as Pick<Residence, "id" | "name">[];
  const images = (imagesRes.data ?? []) as UnitImage[];

  if (!unit) notFound();

  return (
    <div className="flex flex-col gap-6">
      <PageHero
        heading="Edit unit"
        leadingText={unit.name}
        actions={
          <Button href="/admin/units" variant="ghost" label="Back" icon={<ArrowLeft className="h-4 w-4" />} />
        }
      />

      <UnitForm
        residences={residences as Residence[]}
        unitId={id}
        defaultValues={{
          residence_id: unit.residence_id,
          name: unit.name,
          unit_type: unit.unit_type as "room" | "suite" | "cottage" | "villa" | "other",
          floor_location: unit.floor_location ?? undefined,
          capacity: unit.capacity ?? undefined,
          price_per_night: unit.price_per_night ?? undefined,
          description: unit.description ?? undefined,
          is_available: unit.is_available,
        }}
      />

      <Divider className="max-w-[640px]" />

      <Section variant="transparent" padding={0} className="w-full max-w-[640px]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <Heading level={2}>Photos</Heading>
            <Text as="p" color="secondary" display="block" textWrap="pretty">
              These appear on the guest-facing page. The cover photo is shown first.
            </Text>
          </div>
          <UnitImageManager unitId={id} initialImages={images} />
        </div>
      </Section>
    </div>
  );
}
