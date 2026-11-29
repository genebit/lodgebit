import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import AdminShell from "@/components/admin/AdminShell";
import NavigationLoader from "@/components/NavigationLoader";

const PHONE_UA = /Mobi|Android|iPhone|iPod/i;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) return <>{children}</>;

  const user = {
    name: session.user?.name ?? null,
    email: session.user?.email ?? null,
  };
  // Lets AppShell server-render the phone layout (menu toggle, no inline side nav) on phones.
  const defaultIsMobile = PHONE_UA.test((await headers()).get("user-agent") ?? "");

  return (
    <>
      <NavigationLoader />
      <AdminShell user={user} defaultIsMobile={defaultIsMobile}>
        {children}
      </AdminShell>
    </>
  );
}
