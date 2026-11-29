// Responsive contract: PageHero, then the 640px UnitForm column (stacked fields and
// full-width actions on phones, two-column field pairs and inline actions from sm up).
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import PageHero from "@/components/admin/PageHero";
import UnitForm from "@/components/admin/UnitForm";

export const metadata: Metadata = { title: "New Unit" };

export default async function NewUnitPage() {
  const supabase = await createClient();
  const { data: residences } = await supabase.from("residences").select("id, name").order("name");

  return (
    <div className="flex flex-col gap-6">
      <PageHero heading="New Unit" leadingText="Add a room or space guests can book." />
      <UnitForm residences={residences ?? []} />
    </div>
  );
}
