import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Regression: the navigation loader used to stay on screen after a navigation finished.
// Every tab tap must end with it gone (it is the full-screen preloader overlay now).
describe('navigation loader', { session: 'admin' }, () => {
  test('hides after each phone tab bar navigation', async ({ app, browser }) => {
    await app.open('/admin/dashboard');
    const tabBar = browser.locator('nav[aria-label="Primary"]');
    // The full-screen Lodgebit preloader shown while a page change is pending.
    const loader = browser.locator('.lb-overlay:not(#page-preloader)');

    const tabs: [string, string][] = [
      ['Calendar', '/admin/calendar'],
      ['Bookings', '/admin/bookings'],
      ['Bookings', '/admin/bookings'], // same page: nothing loads, nothing shows
      ['Units', '/admin/units'],
      ['Places', '/admin/residences'],
      // Not "Home": on the dev server, the Next dev-tools badge covers the bottom-left tab.
    ];
    for (const [name, url] of tabs) {
      await tabBar.getByRole('link', { name, exact: true }).click();
      // The first visit to a route compiles on the dev server.
      await expect(browser).toHaveURL(url, { timeout: 30_000 });
      await expect(loader).toHaveCount(0, { timeout: 5_000 });
    }
  });
});
