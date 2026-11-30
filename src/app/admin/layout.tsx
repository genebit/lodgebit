import { cookies, headers } from "next/headers";
import { auth } from "@/lib/auth";
import AdminShell from "@/components/admin/AdminShell";
import NavigationLoader from "@/components/NavigationLoader";
import { getAdminPreferences } from "@/lib/preferences.server";
import { SIDENAV_COOKIE, isSideNavCollapsed } from "@/lib/sidenav";

const PHONE_UA = /Mobi|Android|iPhone|iPod/i;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session) return <>{children}</>;

  const user = {
    id: session.user?.id ?? "",
    name: session.user?.name ?? null,
    email: session.user?.email ?? null,
  };
  const requestHeaders = await headers();
  // Lets AppShell server-render the phone layout (menu toggle, no inline side nav) on phones.
  const defaultIsMobile = PHONE_UA.test(requestHeaders.get("user-agent") ?? "");
  // The public site lives on the same origin as the admin (the residence directory at "/").
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const proto = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const publicSiteUrl = `${proto}://${host}/`;
  // Avatar, text size, frame color and color mode from the account page.
  const { preferences, isSaved } = await getAdminPreferences(user.id);
  // Side nav collapsed to its icon rail (the toggle at the bottom of the side nav).
  const defaultSideNavCollapsed = isSideNavCollapsed((await cookies()).get(SIDENAV_COOKIE)?.value);

  return (
    <>
      <NavigationLoader />
      <AdminShell
        user={user}
        preferences={preferences}
        preferencesSaved={isSaved}
        publicSiteUrl={publicSiteUrl}
        defaultIsMobile={defaultIsMobile}
        defaultSideNavCollapsed={defaultSideNavCollapsed}
      >
        {children}
      </AdminShell>
    </>
  );
}
