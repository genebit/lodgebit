// Responsive contract: PageHero, then the 640px ResidenceForm column (stacked fields,
// responsive map height, full-width actions on phones, inline actions from sm up).
import type { Metadata } from "next";
import PageHero from "@/components/admin/PageHero";
import ResidenceForm from "@/components/admin/ResidenceForm";

export const metadata: Metadata = { title: "New Residence" };

export default function NewResidencePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHero heading="New Residence" leadingText="Add a property, its public page and its location." />
      <ResidenceForm />
    </div>
  );
}
