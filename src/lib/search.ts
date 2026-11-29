/**
 * Server-side search for the admin lists (`?q=`). Every word of the query must match: each
 * word becomes one PostgREST `or()` filter (any listed column contains it, or the row links to
 * a record whose name contains it), and the per-word filters are ANDed by chaining.
 */

export const SEARCH_PARAM = "q";
const MAX_LENGTH = 80;
const MAX_WORDS = 4;

type SearchParamValue = string | string[] | undefined;

/**
 * Reads `?q=`. Characters that are LIKE wildcards or PostgREST `or()` syntax (% _ \ " , ( ))
 * become spaces, so a query can never change the filter's structure.
 */
export function parseSearch(value: SearchParamValue): string {
  const raw = (Array.isArray(value) ? value[0] : value) ?? "";
  return raw
    .replace(/[%_\\"(),]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LENGTH);
}

/** The words of a parsed query (at most MAX_WORDS), each matched on its own. */
export function searchWords(query: string): string[] {
  return query ? query.split(" ").slice(0, MAX_WORDS) : [];
}

/**
 * One word's `or()` filter: any of `columns` contains it (case-insensitive), or `idColumn` is
 * one of `ids` (rows of a linked table that matched the word). Returns a filter that matches
 * nothing if there is nothing to match on.
 */
export function wordFilter(word: string, columns: string[], links: { idColumn: string; ids: string[] }[] = []) {
  const parts = columns.map((column) => `${column}.ilike.%${word}%`);
  for (const { idColumn, ids } of links) {
    if (ids.length > 0) parts.push(`${idColumn}.in.(${ids.join(",")})`);
  }
  return parts.join(",");
}

/** A list URL with `q` (and any other params) set, dropping empty values. */
export function listHref(pathname: string, params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

/** The `id`s of a lookup query's rows (`select("id")`), for a `wordFilter` link. */
export function ids(rows: unknown): string[] {
  return ((rows ?? []) as { id: string }[]).map((row) => row.id);
}
