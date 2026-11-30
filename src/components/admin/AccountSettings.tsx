"use client";

// Responsive contract: one 640px column of titled sections (Avatar, Theme, Text size, Page
// background), then a Reset action. Every choice applies at once and saves in the background
// (PreferencesProvider), so the page itself is the preview.
// - Avatar: a profile header with the current avatar, a style switch (Waves, Blobs, Moods) and
//   a grid of candidates in that style (4 per row on phones, 6 from sm); Shuffle draws new ones.
// - Theme: three preview tiles in one row at every width.
// - Text size: four "Aa" tiles, 2 per row on phones and 4 from sm.
// - Page background: six swatches, 3 per row on phones and 6 from sm.
// Choice groups are native radio inputs (arrow keys move the choice), drawn as tiles.

import { useState } from "react";
import { Check, RotateCcw, Shuffle } from "lucide-react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { Section } from "@astryxdesign/core/Section";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { Theme } from "@astryxdesign/core/theme";
import { themes, defaultThemeSlug } from "@/astryx-themes";
import { usePreferences } from "@/components/admin/PreferencesProvider";
import { useAdminAvatarSrc } from "@/components/admin/AdminShell";
import { useTheme } from "@/lib/theme";
import { avatarDataUri, randomAvatarSeed } from "@/lib/avatar";
import {
  AVATAR_STYLE_LABELS,
  AVATAR_STYLES,
  defaultAvatar,
  COLOR_MODE_PRESETS,
  PAGE_BACKGROUND_PRESETS,
  TEXT_SIZE_PRESETS,
  type AvatarStyle,
  type ColorMode,
} from "@/lib/preferences";
import { cn } from "@/lib/utils";

const CANDIDATES = 12;

function freshSeeds() {
  return Array.from({ length: CANDIDATES }, randomAvatarSeed);
}

/**
 * First grid: the current avatar's seed, then seeds derived from it. Deterministic, so the
 * server and the client render the same avatars (Shuffle draws random ones after hydration).
 */
function initialSeeds(currentSeed: string) {
  return [currentSeed, ...Array.from({ length: CANDIDATES - 1 }, (_, i) => `${currentSeed.slice(0, 12)}-${i + 1}`)];
}

/** Section title plus one line of context. */
function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-1">
      <Heading level={2}>{title}</Heading>
      <Text as="p" color="secondary" display="block" textWrap="pretty">
        {description}
      </Text>
    </div>
  );
}

/** A radio drawn as a tile: the native input keeps keyboard and screen reader behavior. */
function ChoiceTile({
  name,
  value,
  checked,
  onSelect,
  label,
  className,
  badgeClassName = "right-2 top-2",
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onSelect: () => void;
  label: string;
  className?: string;
  /** Where the check badge sits (round tiles want it on the edge). */
  badgeClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      data-ripple
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border bg-card transition-[border-color,box-shadow]",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--color-accent)]",
        checked
          ? "border-[var(--color-accent)] shadow-[0_0_0_1px_var(--color-accent)]"
          : "border-border hover:border-[var(--color-border-emphasized)]",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        onChange={onSelect}
        aria-label={label}
        // Covers the whole tile (invisible), so a tap anywhere on it is a tap on the radio.
        className="absolute inset-0 z-10 m-0 h-full w-full cursor-pointer appearance-none opacity-0"
      />
      {children}
      {checked && (
        <span className={cn("absolute flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-accent)] text-[var(--color-on-accent)]", badgeClassName)}>
          <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
        </span>
      )}
    </label>
  );
}

/**
 * Miniature admin frame (side nav, content panel, accent bar) drawn with the real theme tokens
 * in one mode, through a nested Astryx Theme, so it matches the app in either mode.
 */
function ModeSwatch({ mode }: { mode: "light" | "dark" }) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode={mode}>
      <div className="flex h-full w-full gap-1.5 bg-background p-2" aria-hidden>
        <div className="flex w-1/4 flex-col gap-1 pt-1">
          <span className="h-1.5 rounded-full bg-[var(--color-accent)]" />
          <span className="h-1.5 rounded-full bg-[var(--color-border-emphasized)]" />
          <span className="h-1.5 rounded-full bg-[var(--color-border-emphasized)]" />
        </div>
        <div className="flex flex-1 flex-col gap-1 rounded-md bg-surface p-1.5">
          <span className="h-2 w-2/3 rounded-full bg-[var(--color-border-emphasized)]" />
          <span className="h-1.5 w-1/2 rounded-full bg-[var(--color-border)]" />
          <span className="mt-auto h-2.5 w-1/3 rounded-full bg-[var(--color-accent)]" />
        </div>
      </div>
    </Theme>
  );
}

function AvatarSection({ name, email }: { name: string; email: string | null }) {
  const { adminId, preferences, update } = usePreferences();
  const avatarSrc = useAdminAvatarSrc();
  const [style, setStyle] = useState<AvatarStyle>(preferences.avatarStyle);
  // The grid keeps its order when an avatar is picked; only Shuffle replaces it.
  const [seeds, setSeeds] = useState<string[]>(() => initialSeeds(preferences.avatarSeed));

  function shuffle() {
    setSeeds(freshSeeds());
  }

  function surpriseMe() {
    const nextStyle = AVATAR_STYLES[Math.floor(Math.random() * AVATAR_STYLES.length)];
    setStyle(nextStyle);
    setSeeds(freshSeeds());
    update({ avatar: { style: nextStyle, seed: randomAvatarSeed() } });
  }

  return (
    <Section variant="transparent" padding={0}>
      <div className="flex flex-col gap-4">
        <SectionHeader
          title="Avatar"
          description="Pick a style, then choose the one that feels like you. Shuffle for new options."
        />

        <div className="flex items-center gap-4 rounded-lg border border-border bg-card p-4">
          <Avatar src={avatarSrc} name={name} size={72} tooltip={false} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Text weight="semibold" display="block" maxLines={1}>
              {name}
            </Text>
            {email && (
              <Text type="supporting" color="secondary" display="block" maxLines={1}>
                {email}
              </Text>
            )}
            <Text type="supporting" color="secondary" display="block">
              {preferences.avatarIsCustom
                ? `${AVATAR_STYLE_LABELS[preferences.avatarStyle]}, chosen by you`
                : `${AVATAR_STYLE_LABELS[preferences.avatarStyle]}, picked for you`}
            </Text>
          </div>
        </div>

        <SegmentedControl
          label="Avatar style"
          layout="fill"
          value={style}
          onChange={(value) => setStyle(value as AvatarStyle)}
        >
          {AVATAR_STYLES.map((key) => (
            <SegmentedControlItem key={key} value={key} label={AVATAR_STYLE_LABELS[key]} />
          ))}
        </SegmentedControl>

        <div role="radiogroup" aria-label={`${AVATAR_STYLE_LABELS[style]} avatars`} className="grid grid-cols-4 gap-3 sm:grid-cols-6">
          {seeds.map((seed, index) => {
            const selected = preferences.avatarStyle === style && preferences.avatarSeed === seed;
            return (
              <ChoiceTile
                key={`${style}-${seed}`}
                name="avatar"
                value={seed}
                checked={selected}
                onSelect={() => update({ avatar: { style, seed } })}
                label={`${AVATAR_STYLE_LABELS[style]} avatar ${index + 1}`}
                className="aspect-square items-center justify-center rounded-full p-1"
                badgeClassName="right-0 top-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI */}
                <img
                  src={avatarDataUri(style, seed)}
                  alt=""
                  className="h-full w-full rounded-full transition-transform duration-150 group-hover:scale-105 motion-reduce:transition-none"
                />
              </ChoiceTile>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="secondary"
            label="Shuffle"
            icon={<Shuffle className="h-4 w-4" />}
            onClick={shuffle}
            className="w-full sm:w-auto"
          />
          <Button variant="ghost" label="Surprise me" onClick={surpriseMe} className="w-full sm:w-auto" />
          {preferences.avatarIsCustom && (
            <Button
              variant="ghost"
              label="Use automatic avatar"
              onClick={() => {
                update({ avatar: null });
                setStyle(defaultAvatar(adminId).style);
              }}
              className="w-full sm:w-auto"
            />
          )}
        </div>
      </div>
    </Section>
  );
}

function ThemeSection() {
  const { preferences, update } = usePreferences();
  return (
    <Section variant="transparent" padding={0}>
      <div className="flex flex-col gap-4">
        <SectionHeader title="Theme" description="Light, dark, or match your device." />
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-3">
          {COLOR_MODE_PRESETS.map((preset) => (
            <ChoiceTile
              key={preset.key}
              name="color-mode"
              value={preset.key}
              checked={preferences.colorMode === preset.key}
              onSelect={() => update({ colorMode: preset.key as ColorMode })}
              label={`${preset.label} theme. ${preset.description}`}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-border">
                {preset.key === "system" ? (
                  <>
                    <div className="absolute inset-0">
                      <ModeSwatch mode="light" />
                    </div>
                    <div className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">
                      <ModeSwatch mode="dark" />
                    </div>
                  </>
                ) : (
                  <ModeSwatch mode={preset.key} />
                )}
              </div>
              <div className="flex flex-col gap-0.5 p-3">
                <Text weight="semibold" display="block">
                  {preset.label}
                </Text>
                <Text type="supporting" color="secondary" display="block" textWrap="pretty" className="hidden sm:block">
                  {preset.description}
                </Text>
              </div>
            </ChoiceTile>
          ))}
        </div>
      </div>
    </Section>
  );
}

function TextSizeSection() {
  const { preferences, update } = usePreferences();
  return (
    <Section variant="transparent" padding={0}>
      <div className="flex flex-col gap-4">
        <SectionHeader
          title="Text size"
          description="Scales every label, heading and figure. This page changes as you pick."
        />
        <div role="radiogroup" aria-label="Text size" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TEXT_SIZE_PRESETS.map((preset) => (
            <ChoiceTile
              key={preset.key}
              name="text-size"
              value={preset.key}
              checked={preferences.textSize === preset.key}
              onSelect={() => update({ textSize: preset.key })}
              label={`${preset.label} text`}
              className="items-start gap-2 p-4"
            >
              <span
                aria-hidden
                className="font-display leading-none text-[var(--color-text-primary)]"
                style={{ fontSize: `${1.5 * preset.scale}rem` }}
              >
                Aa
              </span>
              <Text weight="semibold" display="block">
                {preset.label}
              </Text>
            </ChoiceTile>
          ))}
        </div>
      </div>
    </Section>
  );
}

function PageBackgroundSection() {
  const { preferences, update } = usePreferences();
  const { theme } = useTheme();
  return (
    <Section variant="transparent" padding={0}>
      <div className="flex flex-col gap-4">
        <SectionHeader
          title="Page background"
          description="The color around your pages. Each one has a light and a dark shade."
        />
        <div role="radiogroup" aria-label="Page background" className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {PAGE_BACKGROUND_PRESETS.map((preset) => (
            <ChoiceTile
              key={preset.key}
              name="page-background"
              value={preset.key}
              checked={preferences.pageBackground === preset.key}
              onSelect={() => update({ pageBackground: preset.key })}
              label={`${preset.label} background`}
              className="items-center gap-2 p-3"
            >
              <span
                aria-hidden
                className="relative h-12 w-12 overflow-hidden rounded-full border border-border"
                style={{ background: theme === "dark" ? preset.dark : preset.light }}
              >
                {/* The other mode's shade in the lower half, so both are visible. */}
                <span
                  className="absolute inset-x-0 bottom-0 h-1/2"
                  style={{ background: theme === "dark" ? preset.light : preset.dark }}
                />
              </span>
              <Text type="supporting" weight="medium" display="block" maxLines={1}>
                {preset.label}
              </Text>
            </ChoiceTile>
          ))}
        </div>
      </div>
    </Section>
  );
}

export default function AccountSettings({ name, email }: { name: string; email: string | null }) {
  const { update, isSaving } = usePreferences();
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-10">
      <AvatarSection name={name} email={email} />
      <ThemeSection />
      <TextSizeSection />
      <PageBackgroundSection />

      <div className="flex flex-col gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div aria-live="polite">
          <Text type="supporting" color="secondary" display="block">
            {isSaving ? "Saving..." : "Changes save automatically."}
          </Text>
        </div>
        <Button
          variant="secondary"
          label="Reset to defaults"
          icon={<RotateCcw className="h-4 w-4" />}
          onClick={() =>
            update({ avatar: null, textSize: "default", pageBackground: "default", colorMode: "dark" })
          }
          className="w-full sm:w-auto"
        />
      </div>
    </div>
  );
}
