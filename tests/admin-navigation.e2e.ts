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

// The side nav collapses to an icon rail from md up, and the choice survives a reload (cookie).
// Read-only: it only sets the lb-sidenav cookie, and the test expands the nav again at the end.
describe('side nav rail', { session: 'admin' }, () => {
  test('collapses to icons, stays collapsed after a reload, and expands again', async ({ app, screen, browser }) => {
    // The side nav is inline from md; on phones it lives in the drawer, which has no rail.
    await browser.setViewport({ width: 1280, height: 800 });
    await app.open('/admin/dashboard');
    const sideNav = screen.getByRole('navigation', { name: 'Side navigation' });
    // The full profile card shows the email; the rail shows only the avatar.
    const email = sideNav.getByText('playwright@lodgebit.test');
    const publicSiteCard = sideNav.getByRole('link', { name: /^Open public site/ });
    await expect(email).toBeVisible();
    await expect(publicSiteCard).toBeVisible();
    // The toggle is a card with a visible label (an icon-only square in the rail).
    await expect(sideNav.getByRole('button', { name: 'Collapse sidebar' })).toContainText('Collapse sidebar');

    // Keyboard, not a click: on the dev server the Next dev-tools badge covers the bottom-left
    // corner, where the toggle sits.
    await sideNav.getByRole('button', { name: 'Collapse sidebar' }).press('Enter');
    await expect(email).toHaveCount(0);
    await expect(publicSiteCard).toHaveCount(0);
    // Icons keep their names (and show them as tooltips).
    await expect(sideNav.getByRole('link', { name: 'Calendar' })).toBeVisible();
    await expect(sideNav.getByRole('link', { name: 'New Booking' })).toBeVisible();

    await app.open('/admin/dashboard');
    await expect(sideNav.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
    await expect(email).toHaveCount(0);

    await sideNav.getByRole('button', { name: 'Expand sidebar' }).press('Enter');
    await expect(email).toBeVisible();
    await expect(sideNav.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
  });
});
