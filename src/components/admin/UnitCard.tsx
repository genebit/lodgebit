"use client";

// Responsive contract: one Card in the units Grid (min 280px wide, so it never squeezes at 390).
// Cover photo (16:9) on top when the unit has one, like the residence cards. Then a header
// row (selection checkbox, unit name over its residence, edit IconButton), a wrapping line of
// facts (type, guests, floor), and a footer with the nightly price and the availability badge.
// While a bulk availability update for this unit saves and reloads, the badge is a Skeleton.

import Image from "next/image";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Heading } from "@astryxdesign/core/Heading";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { BedDouble, Building2, Layers, Pencil, Users } from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { cn } from "@/lib/utils";
import type { Unit } from "@/types";

export interface UnitCardData extends Unit {
  residences: { name: string } | null;
  unit_images: { image_url: string; is_cover: boolean; sort_order: number | null }[];
}

interface UnitCardProps {
  unit: UnitCardData;
  isSelected: boolean;
  onToggle: (id: string) => void;
  /** A bulk availability update for this unit is saving or reloading. */
  isBusy: boolean;
}

/** The cover photo, else the first photo by sort order. */
function coverImage(images: UnitCardData["unit_images"]): string | null {
  const cover = images.find((img) => img.is_cover);
  if (cover) return cover.image_url;
  const [first] = [...images].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return first?.image_url ?? null;
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** One fact on the card: an icon and a short secondary label. */
function Fact({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <Text color="secondary">{children}</Text>
    </span>
  );
}

export default function UnitCard({ unit, isSelected, onToggle, isBusy }: UnitCardProps) {
  const cover = coverImage(unit.unit_images ?? []);
  const editHref = `/admin/units/${unit.id}/edit`;

  return (
    <Card
      padding={0}
      className={cn("overflow-hidden", isSelected && "ring-2 ring-[var(--color-accent)]")}
    >
      {cover && (
        <div className="relative aspect-video w-full bg-muted">
          <Image
            src={cover}
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 400px"
            className="object-cover"
            unoptimized
          />
        </div>
      )}
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <div className="pt-0.5">
            <CheckboxInput
              value={isSelected}
              onChange={() => onToggle(unit.id)}
              label={`Select ${unit.name}`}
              isLabelHidden
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <Heading level={2} className="text-base">
              {unit.name}
            </Heading>
            <Fact icon={Building2}>{unit.residences?.name ?? "No residence"}</Fact>
          </div>
          <IconButton
            href={editHref}
            variant="ghost"
            label={`Edit ${unit.name}`}
            tooltip="Edit"
            icon={<Pencil className="h-4 w-4" />}
            className="-mr-2 -mt-1 shrink-0"
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Fact icon={BedDouble}>{capitalize(unit.unit_type)}</Fact>
          {unit.capacity != null && (
            <Fact icon={Users}>
              {unit.capacity} {unit.capacity === 1 ? "guest" : "guests"}
            </Fact>
          )}
          {unit.floor_location && <Fact icon={Layers}>{unit.floor_location}</Fact>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
          {unit.price_per_night != null ? (
            <Text hasTabularNumbers>
              <Text weight="semibold" hasTabularNumbers>
                ₱{Number(unit.price_per_night).toLocaleString()}
              </Text>{" "}
              <Text color="secondary">/ night</Text>
            </Text>
          ) : (
            <Text color="secondary">No price set</Text>
          )}
          {isBusy ? (
            <Skeleton width={84} height={22} radius="rounded" />
          ) : (
            <StatusBadge kind="availability" value={unit.is_available ? "available" : "unavailable"} />
          )}
        </div>
      </div>
    </Card>
  );
}
