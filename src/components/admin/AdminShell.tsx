"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { Check, ChevronDown, Copy, Globe, LogOut, Moon, PanelLeftClose, PanelLeftOpen, Sun, UserRound } from "lucide-react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { SideNav, SideNavItem, SideNavSection } from "@astryxdesign/core/SideNav";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Avatar } from "@astryxdesign/core/Avatar";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useTheme } from "@/lib/theme";
import { Icon, type IconName } from "@/components/Icon";
import { BrandMark } from "@/components/BrandLogo";
import { cn } from "@/lib/utils";
import { PublicSiteCard } from "@/components/admin/PublicSiteCard";
import { avatarDataUri } from "@/lib/avatar";
import type { Preferences } from "@/lib/preferences";
import { PreferencesProvider, usePreferences } from "@/components/admin/PreferencesProvider";
import { useSheetPresentation } from "@/lib/sheet-presentation";
import { saveSideNavCollapsed } from "@/lib/sidenav";

// Nav icons are the brand kit's UI icons; the current destination shows the orange dot.
type NavItem = { label: string; href: string; icon: IconName };

const MAIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard", icon: "dashboard" },
  { label: "Calendar", href: "/admin/calendar", icon: "calendar" },
  { label: "Bookings", href: "/admin/bookings", icon: "bookings" },
  { label: "Scan Contracts", href: "/admin/ocr", icon: "scanContracts" },
];

const MANAGE_NAV: NavItem[] = [
  { label: "Units", href: "/admin/units", icon: "units" },
  { label: "Residences", href: "/admin/residences", icon: "residences" },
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

/** Flips light/dark and saves it as the account's color mode (see /admin/account). */
function ThemeToggle() {
  const { theme } = useTheme();
  const { update } = usePreferences();
  const isDark = theme === "dark";
  return (
    <IconButton
      variant="ghost"
      label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      icon={isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
      onClick={() => update({ colorMode: isDark ? "light" : "dark" })}
    />
  );
}

/** The signed-in admin's DiceBear avatar (automatic until they pick one on the account page). */
export function useAdminAvatarSrc() {
  const { preferences } = usePreferences();
  return useMemo(
    () => avatarDataUri(preferences.avatarStyle, preferences.avatarSeed),
    [preferences.avatarStyle, preferences.avatarSeed],
  );
}

/** Below md (768px) AppShell swaps to its phone bar; the server seeds the first paint from the UA. */
const PHONE_QUERY = "(max-width: 767.98px)";

function useIsPhone(serverValue: boolean) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(PHONE_QUERY);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(PHONE_QUERY).matches,
    () => serverValue,
  );
}

/**
 * Header CTA: opens the public Lodgebit site (the residence directory at "/") in a new tab,
 * with a copy-link button beside it. Centered in the desktop top bar; on phones (where AppShell
 * would move center content into the drawer) it sits in the bar's end slot as two icon buttons.
 */
function PublicSiteLink({ url, compact = false }: { url: string; compact?: boolean }) {
  const showToast = useToast();
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast({ body: "Public site link copied" });
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast({ body: "Could not copy the link", type: "error" });
    }
  }

  const linkProps = { href: url, target: "_blank", rel: "noopener noreferrer", tooltip: url } as const;
  const globe = <Globe className="h-4 w-4" />;

  return (
    <HStack gap={1} vAlign="center">
      {compact ? (
        <IconButton {...linkProps} variant="ghost" label="View public site" icon={globe} />
      ) : (
        <Button
          {...linkProps}
          variant="secondary"
          size="sm"
          label="View public site"
          icon={globe}
          className="shrink-0"
        />
      )}
      <IconButton
        variant="ghost"
        size={compact ? "md" : "sm"}
        label={copied ? "Link copied" : "Copy public site link"}
        tooltip={copied ? "Copied" : "Copy link"}
        icon={
          copied ? (
            <Check key="check" className="ui-fade h-4 w-4" />
          ) : (
            <Copy key="copy" className="ui-fade h-4 w-4" />
          )
        }
        onClick={copyLink}
      />
    </HStack>
  );
}

function AccountMenu({ user }: { user: AdminShellProps["user"] }) {
  const displayName = user.name ?? user.email ?? "Admin";
  const avatarSrc = useAdminAvatarSrc();
  const sheetPresentation = useSheetPresentation();
  return (
    <DropdownMenu
      alignment="end"
      menuWidth={240}
      presentation={sheetPresentation}
      renderTrigger={(triggerProps) => (
        // A 36px pill (the IconButton height) so it centers on the theme toggle: avatar, then the
        // name from md (phones keep the avatar to save room), then a caret that flips when open.
        <button
          {...triggerProps}
          type="button"
          aria-label="Account menu"
          className={cn(
            "group inline-flex h-9 max-w-[220px] shrink-0 items-center gap-2 rounded-full ps-1 pe-2",
            "transition-colors hover:bg-muted aria-expanded:bg-muted",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
          )}
        >
          <Avatar src={avatarSrc} name={displayName} size="sm" tooltip={false} />
          <span className="hidden min-w-0 truncate text-sm font-medium md:inline">{displayName}</span>
          <ChevronDown
            aria-hidden
            className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-aria-expanded:rotate-180 motion-reduce:transition-none"
          />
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
          label: "Account",
          description: "Avatar, theme and text size",
          href: "/admin/account",
          icon: <UserRound className="h-4 w-4" />,
        },
        { type: "divider" },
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

/**
 * Signed-in admin at the top of the side nav: avatar, name and email (one line each, truncated).
 * The whole card links to the account page, where the avatar and look and feel are chosen.
 */
function ProfileCard({
  user,
  pathname,
  compact = false,
}: {
  user: AdminShellProps["user"];
  pathname: string;
  /** The collapsed rail: just the avatar, ringed in the accent on the account page. */
  compact?: boolean;
}) {
  const displayName = user.name ?? user.email ?? "Admin";
  const avatarSrc = useAdminAvatarSrc();
  const active = isActive(pathname, "/admin/account");
  if (compact) {
    return (
      <Link
        href="/admin/account"
        aria-label={`Account settings for ${displayName}`}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex rounded-full outline-offset-2 transition-shadow",
          "focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]",
          active && "ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-[var(--color-background-body)]",
        )}
      >
        <Avatar src={avatarSrc} name={displayName} size="md" tooltip="Account settings" />
      </Link>
    );
  }
  return (
    <Link
      href="/admin/account"
      aria-label={`Account settings for ${displayName}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-w-0 items-center gap-3 rounded-lg border bg-card p-3 transition-colors",
        "hover:bg-[var(--color-background-card-hover,var(--color-background-muted))]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
        active ? "border-[var(--color-accent)]" : "border-border",
      )}
    >
      <Avatar src={avatarSrc} name={displayName} size="md" tooltip={false} />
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
    </Link>
  );
}

/**
 * Side nav footer card that collapses the nav to its icon rail and back (desktop only).
 * Expanded: a full-width card styled like the profile and public-site cards, with a panel icon
 * and "Collapse sidebar". In the rail: a square icon-only card, "Expand sidebar" as its name
 * and tooltip. It is one button in both states (the Tooltip only switches on), so keyboard
 * focus stays on it across the toggle.
 */
function CollapseSidebarCard({ isCollapsed, onToggle }: { isCollapsed: boolean; onToggle: () => void }) {
  const label = isCollapsed ? "Expand sidebar" : "Collapse sidebar";
  const PanelIcon = isCollapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <Tooltip content={label} placement="end" isEnabled={isCollapsed} hasHoverIndication={false}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!isCollapsed}
        aria-label={isCollapsed ? label : undefined}
        className={cn(
          "flex items-center rounded-lg border border-border bg-card text-start transition-colors",
          "hover:bg-[var(--color-background-card-hover,var(--color-background-muted))]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
          isCollapsed ? "size-11 justify-center self-center" : "w-full gap-3 px-3 py-2.5",
        )}
      >
        <PanelIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
        {!isCollapsed && (
          <Text weight="medium" display="block" maxLines={1}>
            {label}
          </Text>
        )}
      </button>
    </Tooltip>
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
        {[...MAIN_NAV, ...MANAGE_NAV].map(({ label, href, icon }) => {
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
                  <Icon name={icon} active={active} size={20} />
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
  user: { id: string; name?: string | null; email?: string | null };
  /** Saved look and feel (src/lib/preferences.server.ts); defaults when nothing is saved. */
  preferences: Preferences;
  preferencesSaved: boolean;
  /** Absolute URL of the public Lodgebit site, built from the request host by the layout. */
  publicSiteUrl: string;
  /** Server hint from the User-Agent so phones get the phone layout on first paint. */
  defaultIsMobile: boolean;
  /** The side nav starts as the icon rail (cookie read by the layout, src/lib/sidenav.ts). */
  defaultSideNavCollapsed: boolean;
  children: React.ReactNode;
}

/**
 * Admin frame. The frame (AppShell background, top nav, side nav) follows the color mode:
 * Wild Sand in light, Mirage in dark (theme part styles on app-shell*, dark only).
 * Responsive contract:
 *   >= md (768): TopNav (brand, centered public-site link + copy, theme, account) + SideNav (profile card, full-width primary
 *                "New Booking" button, then Main / Manage, the public-site card, and the "Collapse sidebar" card) +
 *                content. Collapsed, the SideNav is an icon rail: avatar, an icon-only New Booking button, the nav
 *                icons (labels as tooltips) and a square "Expand sidebar" card; the public-site card is dropped (the
 *                top bar links the site too). The choice is kept in a cookie (src/lib/sidenav.ts), so the server
 *                renders it.
 *   <  md:       TopNav with menu toggle and icon-only public-site link + copy (SideNav content in a MobileNav drawer)
 *                + bottom tab bar for the six destinations; content reserves its height.
 */
export default function AdminShell({
  user,
  preferences,
  preferencesSaved,
  publicSiteUrl,
  defaultIsMobile,
  defaultSideNavCollapsed,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const isPhone = useIsPhone(defaultIsMobile);
  const [isNavCollapsed, setIsNavCollapsed] = useState(defaultSideNavCollapsed);
  // The phone drawer always shows the full nav; the rail is a desktop (md+) layout.
  const isRail = !isPhone && isNavCollapsed;

  function handleCollapsedChange(next: boolean) {
    setIsNavCollapsed(next);
    saveSideNavCollapsed(next);
  }

  const navSection = (title: string, items: NavItem[]) => (
    <SideNavSection title={title}>
      {items.map(({ label, href, icon }) => (
        <SideNavItem
          key={href}
          label={label}
          href={href}
          icon={<Icon name={icon} active={isActive(pathname, href)} size={20} />}
          isSelected={isActive(pathname, href)}
        />
      ))}
    </SideNavSection>
  );

  return (
    <PreferencesProvider adminId={user.id} initial={preferences} isSaved={preferencesSaved}>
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
              logo={<BrandMark size={24} />}
            />
          }
          centerContent={isPhone ? undefined : <PublicSiteLink url={publicSiteUrl} />}
          endContent={
            // md:pe-2 + TopNav's own padding keeps the account pill as far from the right edge as
            // the brand mark is from the left.
            <HStack gap={1} vAlign="center" className="md:pe-2">
              {isPhone && <PublicSiteLink url={publicSiteUrl} compact />}
              <ThemeToggle />
              <AccountMenu user={user} />
            </HStack>
          }
        />
      }
      sideNav={
        <SideNav
          // Desktop only, and toggled by our own card in the footer (CollapseSidebarCard), so
          // Astryx's chevron button is off. The phone drawer has no rail.
          collapsible={
            isPhone
              ? false
              : { isCollapsed: isNavCollapsed, onCollapsedChange: handleCollapsedChange, hasButton: false }
          }
          footer={
            <div className="flex flex-col gap-2">
              {!isRail && <PublicSiteCard url={publicSiteUrl} />}
              {!isPhone && (
                <CollapseSidebarCard
                  isCollapsed={isNavCollapsed}
                  onToggle={() => handleCollapsedChange(!isNavCollapsed)}
                />
              )}
            </div>
          }
          topContent={
            isRail ? (
              <div className="flex flex-col items-center gap-3">
                <ProfileCard user={user} pathname={pathname} compact />
                <IconButton
                  variant="primary"
                  label="New Booking"
                  tooltip="New Booking"
                  href="/admin/bookings/new"
                  icon={<Icon name="newBooking" size={18} />}
                />
              </div>
            ) : (
              // The side nav pads its top by --spacing-2; pull the profile card up by the same
              // amount so its top edge lines up with the content panel's top edge (desktop only;
              // in the phone drawer the card keeps its padding under the drawer header).
              <div className="flex flex-col gap-3 md:-mt-[var(--spacing-2)]">
                <ProfileCard user={user} pathname={pathname} />
                <Button
                  variant="primary"
                  label="New Booking"
                  href="/admin/bookings/new"
                  icon={<Icon name="newBooking" size={18} />}
                  className="w-full"
                />
              </div>
            )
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
    </PreferencesProvider>
  );
}
