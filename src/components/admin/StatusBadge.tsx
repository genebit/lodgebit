import { Badge } from "@astryxdesign/core/Badge";

type BadgeVariant = React.ComponentProps<typeof Badge>["variant"];

/**
 * One color language for every status in the admin, in light and dark mode:
 * booking status, booking-log action, Facebook post status, booking source, unit availability.
 * Pending yellow, confirmed green, completed purple, cancelled red (unchanged from before).
 */
const VARIANTS = {
  booking: { pending: "yellow", confirmed: "green", completed: "purple", cancelled: "red" },
  log: { created: "green", updated: "blue", confirmed: "purple", cancelled: "red", deleted: "neutral" },
  post: { posted: "green", pending: "yellow", failed: "red" },
  source: { manual: "neutral", ocr: "info" },
  availability: { available: "green", unavailable: "neutral" },
} satisfies Record<string, Record<string, BadgeVariant>>;

export type StatusKind = keyof typeof VARIANTS;

function humanize(value: string) {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function StatusBadge({ kind, value, label }: { kind: StatusKind; value: string; label?: string }) {
  const variant = (VARIANTS[kind] as Record<string, BadgeVariant>)[value] ?? "neutral";
  return <Badge variant={variant} label={label ?? humanize(value)} />;
}
