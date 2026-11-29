/**
 * "Hide amounts" preference for the dashboard. Stored in a cookie (not localStorage) so the
 * server renders the page already masked: no amounts flash on screen before hydration.
 */
export const HIDE_FINANCIALS_COOKIE = "lodgebit_hide_financials";

/** What masked money renders as. Bullets, not digits, so nothing leaks the magnitude. */
export const MASKED_AMOUNT = "₱ •••••";

/** Persists the preference for a year on every admin path. Client-only. */
export function saveHideFinancials(hidden: boolean) {
  document.cookie = `${HIDE_FINANCIALS_COOKIE}=${hidden ? "1" : "0"}; path=/admin; max-age=31536000; samesite=lax`;
}
