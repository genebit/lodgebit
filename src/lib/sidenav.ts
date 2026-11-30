// Whether the admin side nav is collapsed to its icon rail. Stored in a cookie (not
// localStorage) so the admin layout can read it on the server and render the right width on
// the first paint, with no jump after hydration. Per browser, like the color mode cache.

export const SIDENAV_COOKIE = "lb-sidenav";
const COLLAPSED = "collapsed";

/** Server: the cookie's value (from `cookies()`) as a boolean. */
export function isSideNavCollapsed(value: string | undefined): boolean {
  return value === COLLAPSED;
}

/** Client: remembers the choice for a year. */
export function saveSideNavCollapsed(isCollapsed: boolean) {
  document.cookie = `${SIDENAV_COOKIE}=${isCollapsed ? COLLAPSED : "expanded"}; path=/admin; max-age=31536000; samesite=lax`;
}
