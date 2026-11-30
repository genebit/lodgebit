"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  Building2,
  CalendarDays,
  ClipboardList,
  DoorOpen,
  LayoutDashboard,
  LogOut,
  Moon,
  Plus,
  ScanText,
  Sun,
} from "lucide-react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Avatar } from "@astryxdesign/core/Avatar";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

type NavItem = { label: string; href: string; icon: React.ElementType };

const MAIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Calendar", href: "/admin/calendar", icon: CalendarDays },
  { label: "Bookings", href: "/admin/bookings", icon: ClipboardList },
  { label: "Scan Contracts", href: "/admin/ocr", icon: ScanText },
];

const MANAGE_NAV: NavItem[] = [
  { label: "Units", href: "/admin/units", icon: DoorOpen },
  { label: "Residences", href: "/admin/residences", icon: Building2 },
];

/** Shorter labels for the phone tab bar, where six destinations share 390px. */
const TAB_LABELS: Record<string, string> = {
  "/admin/dashboard": "Home",
  "/admin/ocr": "Scan",
  "/admin/residences": "Places",
};

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <IconButton
      variant="ghost"
      label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      icon={isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    />
  );
}

function AccountMenu({ user }: { user: AdminShellProps["user"] }) {
  const displayName = user.name ?? user.email ?? "Admin";
  return (
    <DropdownMenu
      alignment="end"
      menuWidth={240}
      presentation="adaptive"
      renderTrigger={(triggerProps) => (
        <button
          {...triggerProps}
          type="button"
          aria-label="Account menu"
          className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <Avatar name={displayName} size="sm" tooltip={false} />
        </button>
      )}
      header={
        <div className="px-3 py-2 min-w-0">
          <Text weight="semibold" display="block" maxLines={1}>
            {displayName}
          </Text>
          {user.email && (
            <Text type="supporting" color="secondary" display="block" maxLines={1}>
              {user.email}
            </Text>
          )}
        </div>
      }
      items={[
        {
          label: "Sign Out",
          icon: <LogOut className="h-4 w-4" />,
          variant: "destructive",
          onClick: () => signOut({ callbackUrl: "/admin/login" }),
        },
      ]}
    />
  );
}

/** Signed-in admin at the top of the side nav: avatar, name and email (one line each, truncated). */
function ProfileCard({ user }: { user: AdminShellProps["user"] }) {
  const displayName = user.name ?? user.email ?? "Admin";
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-lg border border-border bg-card p-3">
      <Avatar name={displayName} size="md" tooltip={false} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Text weight="semibold" display="block" maxLines={1}>
          {displayName}
        </Text>
        {user.email && user.email !== displayName && (
          <Text type="supporting" color="secondary" display="block" maxLines={1}>
            {user.email}
          </Text>
        )}
      </div>
    </div>
  );
}

/** Phone-only bottom tab bar: the same six destinations as the side nav, in thumb reach. */
function MobileTabBar({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Primary"
      className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background"
      // Exactly --phone-tab-bar-height tall (border-box: items + border + home-indicator inset),
      // so the booking form's fixed action bar can sit right on top of it.
      style={{ height: "var(--phone-tab-bar-height)", paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="grid grid-cols-6">
        {[...MAIN_NAV, ...MANAGE_NAV].map(({ label, href, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  "active:scale-[0.97] motion-reduce:active:scale-100",
                  active ? "text-[var(--color-text-accent)]" : "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active && "bg-[var(--color-accent-muted)]",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.25 : 1.75} />
                </span>
                {TAB_LABELS[href] ?? label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

interface AdminShellProps {
  user: { name?: string | null; email?: string | null };
  /** Server hint from the User-Agent so phones get the phone layout on first paint. */
  defaultIsMobile: boolean;
  children: React.ReactNode;
}

/**
 * Admin frame. The frame (AppShell background, top nav, side nav) follows the color mode:
 * Wild Sand in light, Mirage in dark (theme part styles on app-shell*, dark only).
 * Responsive contract:
 *   >= md (768): TopNav (brand, theme, account) + SideNav (profile card, full-width primary
 *                "New Booking" button, then Main / Manage) + content
 *   <  md:       TopNav with menu toggle (SideNav content in a MobileNav drawer)
 *                + bottom tab bar for the six destinations; content reserves its height.
 */
export default function AdminShell({ user, defaultIsMobile, children }: AdminShellProps) {
  const pathname = usePathname();

  const navSection = (title: string, items: NavItem[]) => (
    <SideNavSection title={title}>
      {items.map(({ label, href, icon: Icon }) => (
        <SideNavItem
          key={href}
          label={label}
          href={href}
          icon={<Icon className="h-4 w-4" />}
          isSelected={isActive(pathname, href)}
        />
      ))}
    </SideNavSection>
  );

  return (
    <AppShell
      variant="elevated"
      height="fill"
      contentPadding={0}
      mobileNav={{ breakpoint: "md", defaultIsMobile }}
      topNav={
        <TopNav
          label="Admin"
          heading={
            <TopNavHeading
              heading="Lodgebit"
              headingHref="/admin/dashboard"
              logo={<Image src="/images/logo/logo.svg" alt="" width={24} height={24} className="h-6 w-6" />}
            />
          }
          endContent={
            <HStack gap={1} vAlign="center">
              <ThemeToggle />
              <AccountMenu user={user} />
            </HStack>
          }
        />
      }
      sideNav={
        <SideNav
          topContent={
            // The side nav pads its top by --spacing-2; pull the profile card up by the same
            // amount so its top edge lines up with the content panel's top edge (desktop only; in
            // the phone drawer the card keeps its padding under the drawer header).
            <div className="flex flex-col gap-3 md:-mt-[var(--spacing-2)]">
              <ProfileCard user={user} />
              <Button
                variant="primary"
                label="New Booking"
                href="/admin/bookings/new"
                icon={<Plus className="h-4 w-4" />}
                className="w-full"
              />
            </div>
          }
        >
          {navSection("Main", MAIN_NAV)}
          {navSection("Manage", MANAGE_NAV)}
        </SideNav>
      }
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8 md:pb-12">
        {children}
      </div>
      <MobileTabBar pathname={pathname} />
    </AppShell>
  );
}
