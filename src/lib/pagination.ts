/** Server-side pagination helpers for admin lists (Supabase `.range()` + `count: "exact"`). */

export const PAGE_SIZE = 20;

type SearchParamValue = string | string[] | undefined;

/** Reads `?page=` as a 1-based positive integer; anything invalid is page 1. */
export function parsePage(value: SearchParamValue): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

/** Inclusive row range for Supabase `.range(from, to)`. */
export function pageRange(page: number, pageSize = PAGE_SIZE): [number, number] {
  const from = (page - 1) * pageSize;
  return [from, from + pageSize - 1];
}

export function firstParam(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
