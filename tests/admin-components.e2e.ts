import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Read-only checks of the Astryx components in the admin panel. None of these tests
// submit data: the app talks to a live Supabase project.
describe('admin components', { session: 'admin' }, () => {
  test('toggles dark mode from the top bar', async ({ app, screen, browser }) => {
    await app.open('/admin/dashboard');
    const html = browser.locator('html');
    const wasDark = (await html.getAttribute('data-theme')) === 'dark';

    await screen.getByRole('button', { name: wasDark ? 'Switch to light mode' : 'Switch to dark mode' }).tap();

    await expect(html).toHaveAttribute('data-theme', wasDark ? 'light' : 'dark');
  });

  test('opens the account menu with a sign-out action', async ({ app, screen }) => {
    await app.open('/admin/dashboard');

    await screen.getByRole('button', { name: 'Account menu' }).tap();

    await expect(screen.getByRole('menuitem', { name: 'Sign Out' })).toBeVisible();
  });

  test('shows the bulk-action bar after selecting all bookings', async ({ app, screen }) => {
    await app.open('/admin/bookings');

    await screen.getByRole('checkbox', { name: 'Select all' }).tap();

    await expect(screen.getByText(/\d+ selected/)).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Clear' })).toBeVisible();
  });

  test('flags the guest step fields when Next is tapped on an empty booking', async ({ app, screen }) => {
    await app.open('/admin/bookings/new');

    await screen.getByRole('button', { name: 'Next', exact: true }).tap();

    await expect(screen.getByText('Select a unit')).toBeVisible();
    await expect(screen.getByText('Name must be at least 2 characters')).toBeVisible();
  });

  test('offers the residence units in the booking unit selector', async ({ app, screen }) => {
    await app.open('/admin/bookings/new');

    await screen.getByRole('combobox', 'Unit Required').tap();

    await expect(screen.getByRole('option').first()).toBeVisible();
  });
});

describe('bookings list', { session: 'admin' }, () => {
  test('filters bookings by status from the tabs', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings');

    await screen.getByText('Completed', { exact: true }).first().tap();

    await expect(browser).toHaveURL('/admin/bookings?status=completed');
  });

  test('shows the first page of results with a total count', async ({ app, screen }) => {
    await app.open('/admin/bookings');

    await expect(screen.getByText(/^1 to \d+ of \d+ bookings$/)).toBeVisible();
  });
});

describe('booking calendar', { session: 'admin' }, () => {
  test('shows every booking in the month instead of "+N more"', async ({ app, screen, browser }) => {
    await app.open('/admin/calendar');
    await screen.getByRole('button', 'Previous month').tap();
    await screen.getByRole('button', 'Previous month').tap();

    const hidden = await browser.evaluate(() => document.querySelectorAll('.rbc-show-more').length);
    expect(hidden).toBe(0);
  });
});

describe('dashboard booked-dates calendar', { session: 'admin' }, () => {
  test('shows the same booked days whatever period tab is selected', async ({ app, screen, browser }) => {
    await app.open('/admin/dashboard');
    const countBooked = () =>
      browser.evaluate(
        () => [...document.querySelectorAll('td')].filter((td) => td.className.includes('accent-muted')).length,
      );

    await screen.getByRole('radio', { name: 'All time' }).tap();
    const allTime = await countBooked();
    for (const tab of ['Week', 'Month', 'Year']) {
      await screen.getByRole('radio', { name: tab }).tap();
      expect(await countBooked()).toBe(allTime);
    }
  });
});

describe('units grid', { session: 'admin' }, () => {
  test('shows units as cards and selects them for bulk availability', async ({ app, screen }) => {
    await app.open('/admin/units');

    await expect(screen.getByRole('link', { name: /^Edit / }).first()).toBeVisible();
    await screen.getByRole('checkbox', { name: 'Select all' }).tap();

    await expect(screen.getByText(/\d+ selected/)).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Mark Available' })).toBeVisible();
  });
});

describe('dashboard hide amounts', { session: 'admin' }, () => {
  test('masks every amount and remembers the choice across a reload', async ({ app, screen }) => {
    await app.open('/admin/dashboard');
    const revenue = screen.getByRole('region', { name: 'Gross revenue' });

    if (await screen.getByRole('button', { name: 'Show amounts' }).isVisible()) {
      await screen.getByRole('button', { name: 'Show amounts' }).tap();
    }
    await expect(revenue).not.toContainText('•••');

    await screen.getByRole('button', { name: 'Hide amounts' }).tap();
    await expect(revenue).toContainText('₱ •••••');
    await expect(screen.getByText('Amounts hidden')).toBeVisible();

    await app.open('/admin/dashboard');
    await expect(screen.getByRole('region', { name: 'Gross revenue' })).toContainText('₱ •••••');

    // Leave the preference as it was found (shown) for other tests and the developer.
    await screen.getByRole('button', { name: 'Show amounts' }).tap();
    await expect(screen.getByRole('region', { name: 'Gross revenue' })).not.toContainText('•••');
  });
});

describe('dashboard share performance', { session: 'admin' }, () => {
  test('opens a story preview from the toolbar share button', async ({ app, screen, browser }) => {
    await app.open('/admin/dashboard');
    await screen.getByRole('button', { name: 'Share performance' }).tap();

    const dialog = screen.getByRole('dialog', { name: 'Share performance' });
    await expect(dialog).toBeVisible();
    const preview = browser.locator('img[alt^="Story image of"]');
    await expect(preview).toBeVisible({ timeout: 30_000 });
    const size = () => browser.evaluate(async () => {
      const img = document.querySelector('img[alt^="Story image of"]') as HTMLImageElement;
      if (!img.complete) await new Promise((r) => (img.onload = r));
      return `${img.naturalWidth}x${img.naturalHeight}`;
    });
    expect(await size()).toBe('1080x1920');

    await screen.getByRole('switch', { name: /Include revenue/ }).tap();
    await expect(preview).toHaveAttribute('alt', /with revenue/, { timeout: 30_000 });
    await expect(screen.getByRole('button', { name: 'Download' })).toBeEnabled();
    await app.screenshot('share-dialog-phone');

    await screen.getByRole('button', { name: /Close/ }).tap();
    await expect(dialog).toBeHidden();
  });
});
