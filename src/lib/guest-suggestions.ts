/** A past guest, merged from every non-deleted booking under the same name. */
export interface GuestSuggestion {
  /** Name as written on the guest's most recent booking. */
  name: string;
  /** Most recent non-empty contact number, or null when none was ever recorded. */
  contact: string | null;
  /** Pax on the most recent booking. */
  pax: number | null;
  /** Check-in date (yyyy-MM-dd) of the most recent booking. */
  lastCheckIn: string;
  /** Number of bookings under this name. */
  stays: number;
}

export interface GuestBookingRow {
  guest_name: string;
  guest_contact: string | null;
  pax: number | null;
  check_in: string;
}

export const GUEST_SUGGESTION_LIMIT = 10;

/** Case- and spacing-insensitive form of a name, used to group bookings by guest. */
export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Words of a search query, at most four, so each can be matched on its own. */
export function queryWords(query: string): string[] {
  return normalizeName(query).split(" ").filter(Boolean).slice(0, 4);
}

/**
 * Merges booking rows (newest first) into one suggestion per guest name, then ranks them:
 * names that start with the query first, then guests with more stays, then the most recent.
 */
export function toGuestSuggestions(rows: GuestBookingRow[], query: string): GuestSuggestion[] {
  const byName = new Map<string, GuestSuggestion>();
  for (const row of rows) {
    const key = normalizeName(row.guest_name);
    const contact = row.guest_contact?.trim() || null;
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, {
        name: row.guest_name.trim().replace(/\s+/g, " "),
        contact,
        pax: row.pax,
        lastCheckIn: row.check_in.slice(0, 10),
        stays: 1,
      });
      continue;
    }
    existing.stays += 1;
    if (!existing.contact && contact) existing.contact = contact;
  }

  const q = normalizeName(query);
  return [...byName.values()]
    .sort((a, b) => {
      const aPrefix = normalizeName(a.name).startsWith(q) ? 0 : 1;
      const bPrefix = normalizeName(b.name).startsWith(q) ? 0 : 1;
      if (aPrefix !== bPrefix) return aPrefix - bPrefix;
      if (a.stays !== b.stays) return b.stays - a.stays;
      return b.lastCheckIn.localeCompare(a.lastCheckIn);
    })
    .slice(0, GUEST_SUGGESTION_LIMIT);
}
