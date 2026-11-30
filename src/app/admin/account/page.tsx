// Responsive contract: PageHero, then the 640px AccountSettings column (avatar, theme, text
// size, page background). The preferences themselves come from the admin layout
// (PreferencesProvider), so this page only needs the signed-in name and email.
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import PageHero from "@/components/admin/PageHero";
import AccountSettings from "@/components/admin/AccountSettings";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const session = await auth();
  const email = session?.user?.email ?? null;
  const name = session?.user?.name ?? email ?? "Admin";

  return (
    <div className="flex flex-col gap-6">
      <PageHero heading="Account" leadingText="Make Lodgebit yours: your avatar, theme, text size and background." />
      <AccountSettings name={name} email={email} />
    </div>
  );
}
