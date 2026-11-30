"use client";

// Responsive contract: a list directly under the Guest Name field, in that field's column
// (full width on phones, the left column from sm).
// Each past guest is one tappable row at least 56px tall: avatar, name, then contact, stays
// and last check-in on one wrapping line, and a "Use" affordance at the end. The rows scroll
// inside a box capped at 18rem (about three and a half rows), so the form below stays close.
// From 2 typed characters a "Searching past guests…" line with a spinner shows until the
// answer arrives (earlier rows stay, dimmed, so nothing jumps). Nothing else renders when no
// past guest matches, and the list hides once a suggestion is applied.

import { useEffect, useState } from "react";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Banner } from "@astryxdesign/core/Banner";
import { Text } from "@astryxdesign/core/Text";
import { Spinner } from "@astryxdesign/core/Spinner";
import { normalizeName, type GuestSuggestion } from "@/lib/guest-suggestions";
import { cn } from "@/lib/utils";

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 250;

interface GuestSuggestionsProps {
  /** The guest name typed so far. */
  name: string;
  /** The contact number currently in the form. */
  contact: string;
  onPick: (guest: GuestSuggestion) => void;
  className?: string;
}

type Result = { query: string; status: "loading" | "ready" | "error"; guests: GuestSuggestion[] };

function formatDay(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}

function describe(guest: GuestSuggestion): string {
  return [
    guest.contact,
    `${guest.stays} ${guest.stays === 1 ? "stay" : "stays"}`,
    `last ${formatDay(guest.lastCheckIn)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Suggests past guests whose names contain every word typed so far (GET
 * /api/guests/suggestions). Picking one hands it to `onPick`, which fills the form.
 */
export function GuestSuggestions({ name, contact, onPick, className }: GuestSuggestionsProps) {
  const query = name.trim();
  const [result, setResult] = useState<Result | null>(null);
  // The guest just picked: the form now holds their name, so no new search spinner flashes.
  const [picked, setPicked] = useState<GuestSuggestion | null>(null);

  useEffect(() => {
    if (query.length < MIN_QUERY_LENGTH) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setResult((prev) => ({ query, status: "loading", guests: prev?.guests ?? [] }));
      try {
        const res = await fetch(`/api/guests/suggestions?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const { guests } = (await res.json()) as { guests: GuestSuggestion[] };
        setResult({ query, status: "ready", guests });
      } catch {
        if (!controller.signal.aborted) setResult({ query, status: "error", guests: [] });
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  if (query.length < MIN_QUERY_LENGTH) return null;

  const typed = normalizeName(query);
  const isApplied = (g: GuestSuggestion) =>
    normalizeName(g.name) === typed && (g.contact ?? "") === contact.trim();
  // Already applied: the form holds a past guest's name and contact, so stop suggesting.
  if (picked && isApplied(picked)) return null;

  // Waiting for the debounce or the request for what is typed now.
  const isSearching = !result || result.query !== query || result.status === "loading";

  if (!isSearching && result.status === "error") {
    return (
      <div className={cn("ui-enter", className)}>
        <Banner
          status="error"
          title="Could not load past guests"
          description="You can still type the guest details by hand."
        />
      </div>
    );
  }

  const guests = result?.status === "error" ? [] : (result?.guests ?? []);
  if (guests.some(isApplied)) return null;
  if (!isSearching && guests.length === 0) return null;

  return (
    <section className={cn("ui-enter", className)} aria-label="Past guests with a similar name" aria-busy={isSearching || undefined}>
      <div className="flex flex-col gap-2">
        {isSearching ? (
          <div role="status" className="flex items-center gap-2">
            <Spinner size="sm" aria-label="Searching past guests" />
            <Text size="sm" color="secondary">
              Searching past guests…
            </Text>
          </div>
        ) : (
          <Text size="sm" color="secondary">
            Past guests with a similar name. Tap one to fill in their details.
          </Text>
        )}
        {guests.length > 0 && (
          <ul
            className={cn(
              "flex max-h-72 flex-col gap-2 overflow-y-auto overscroll-contain rounded-lg transition-opacity",
              isSearching && "opacity-60",
            )}
          >
            {guests.map((guest) => (
              <li key={guest.name}>
                <button
                  type="button"
                  onClick={() => {
                    setPicked(guest);
                    onPick(guest);
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-accent)]"
                >
                  <Avatar name={guest.name} size="md" tooltip={false} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <Text weight="semibold" display="block" className="truncate">
                      {guest.name}
                    </Text>
                    <Text size="sm" color="secondary" display="block">
                      {describe(guest)}
                    </Text>
                  </span>
                  <Text size="sm" weight="semibold" color="accent" className="shrink-0">
                    Use
                  </Text>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
