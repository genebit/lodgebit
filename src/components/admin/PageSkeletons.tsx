/*
 * Responsive contract (route loading placeholders): building blocks for the per-route
 * `loading.tsx` files. Each block mirrors the real component's container so nothing jumps
 * when content streams in: HeroSkeleton = PageHero (title over actions on phones, one row
 * from sm), FormSkeleton = the 640px form column (fields one per row on phones, pairs from
 * sm, actions full-width on phones), CardGridSkeleton = the residences Grid (min 280px, max 3).
 * Widths are percentages capped in px so nothing overflows at 390.
 */
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Skeleton } from "@astryxdesign/core/Skeleton";

/** Wrapper that announces the placeholder once to assistive tech. */
export function LoadingRegion({ label = "Loading page", className, children }: { label?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className ?? "flex flex-col gap-6"} role="status" aria-busy="true" aria-label={label}>
      {children}
    </div>
  );
}

/**
 * PageHero placeholder: an optional back link (`hasBack`) on its own line, the h1 + one line of
 * context, plus `actions` button placeholders.
 */
export function HeroSkeleton({ actions = 0, hasBack = false }: { actions?: number; hasBack?: boolean }) {
  const hero = (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="w-3/5 max-w-[280px]">
          <Skeleton height={30} />
        </div>
        <div className="w-4/5 max-w-[440px]">
          <Skeleton height={18} index={1} />
        </div>
      </div>
      {actions > 0 && (
        <div className="flex shrink-0 gap-2">
          {Array.from({ length: actions }, (_, i) => (
            <Skeleton key={i} width={i === actions - 1 ? 120 : 84} height={36} index={2 + i} />
          ))}
        </div>
      )}
    </div>
  );
  return (
    <div className="flex flex-col gap-2 pb-2">
      {hasBack && <Skeleton width={110} height={28} />}
      {hero}
    </div>
  );
}

/** ListSearch placeholder: one input, full width on phones and at most 384px from sm. */
export function SearchSkeleton() {
  return (
    <div className="w-full sm:max-w-sm">
      <Skeleton height={44} />
    </div>
  );
}

/** One labelled input placeholder (label line + control). */
export function FieldSkeleton({ height = 36, index = 0 }: { height?: number; index?: number }) {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton width="40%" height={14} index={index} />
      <Skeleton height={height} index={index} />
    </div>
  );
}

export interface FormSectionShape {
  /** Number of single-line fields. */
  fields: number;
  /** Lay fields out two per row from sm. */
  isPaired?: boolean;
  /** Extra tall block after the fields (textarea, map, upload zone), in px. */
  tallBlock?: number;
}

/** A titled form section: heading + its fields. */
export function FormSectionSkeleton({ shape, index = 0 }: { shape: FormSectionShape; index?: number }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="w-2/5 max-w-[180px]">
        <Skeleton height={24} index={index} />
      </div>
      {shape.fields > 0 && (
        <div className={shape.isPaired ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : "flex flex-col gap-4"}>
          {Array.from({ length: shape.fields }, (_, i) => (
            <FieldSkeleton key={i} index={index + i} />
          ))}
        </div>
      )}
      {shape.tallBlock ? <Skeleton height={shape.tallBlock} index={index + 1} /> : null}
    </div>
  );
}

/** The 640px form column used by BookingForm, UnitForm and ResidenceForm, ending in its actions. */
export function FormSkeleton({ sections, steps = 0 }: { sections: FormSectionShape[]; steps?: number }) {
  return (
    <div className="flex w-full max-w-[640px] flex-col gap-8">
      {steps > 0 && <StepperSkeleton steps={steps} />}
      {sections.map((shape, i) => (
        <FormSectionSkeleton key={i} shape={shape} index={i} />
      ))}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="w-full sm:w-[150px]">
          <Skeleton height={36} index={sections.length} />
        </div>
        <div className="w-full sm:w-[90px]">
          <Skeleton height={36} index={sections.length + 1} />
        </div>
      </div>
    </div>
  );
}

/** Horizontal Stepper placeholder: per step, a track segment over an indicator and a label. */
export function StepperSkeleton({ steps }: { steps: number }) {
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${steps}, minmax(0, 1fr))` }}>
      {Array.from({ length: steps }, (_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton height={4} index={i} />
          <div className="flex items-center gap-2">
            <Skeleton width={24} height={24} radius="rounded" index={i} />
            <div className="w-3/5 max-w-[80px]">
              <Skeleton height={16} index={i} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Residence card grid placeholder: cover, name, address, counts, footer link. */
export function CardGridSkeleton({ cards = 3 }: { cards?: number }) {
  return (
    <Grid columns={{ minWidth: 280, max: 3 }} gap={4}>
      {Array.from({ length: cards }, (_, i) => (
        <Card key={i} padding={0} className="overflow-hidden">
          <div className="aspect-video w-full">
            <Skeleton radius="none" index={i} />
          </div>
          <div className="flex flex-col gap-3 p-4">
            <Skeleton width="60%" height={20} index={i} />
            <Skeleton width="85%" height={16} index={i} />
            <Skeleton width="45%" height={16} index={i} />
            <div className="border-t border-border pt-3">
              <Skeleton width={130} height={16} index={i} />
            </div>
          </div>
        </Card>
      ))}
    </Grid>
  );
}

/** BookingForm's three steps, and its first step: Contract scan zone, Guest (unit + 3 fields). */
export const BOOKING_FORM_STEPS = 3;
export const BOOKING_FORM_SHAPE: FormSectionShape[] = [
  { fields: 0, tallBlock: 72 },
  { fields: 4, isPaired: true },
];

/** UnitForm: Details (residence, name/type, floor, description), Pricing & capacity. */
export const UNIT_FORM_SHAPE: FormSectionShape[] = [
  { fields: 4, tallBlock: 84 },
  { fields: 2, isPaired: true, tallBlock: 24 },
];

/** ResidenceForm: Details (+ description), Public page, Location (+ map), Facebook. */
export const RESIDENCE_FORM_SHAPE: FormSectionShape[] = [
  { fields: 1, tallBlock: 84 },
  { fields: 1 },
  { fields: 1, tallBlock: 256 },
  { fields: 2 },
];
