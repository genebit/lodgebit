import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Regression: the navigation loader (spinner pill at the top center) used to stay on
// screen after a navigation finished. Every tab tap must end with it hidden.
describe('navigation loader', { session: 'admin' }, () => {
  test('hides after each phone tab bar navigation', async ({ app, browser }) => {
    await app.open('/admin/dashboard');
    const tabBar = browser.locator('nav[aria-label="Primary"]');
    const loader = browser.locator('[aria-label="Loading page"]');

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
