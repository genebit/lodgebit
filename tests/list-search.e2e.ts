import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// Server-side search (?q=) on the admin lists. Read-only. Waits allow 15s: under the full
// parallel suite the dev server can take longer than the default to answer a search.
const SLOW = { timeout: 15_000 };
describe('list search', { session: 'admin' }, () => {
  test('finds bookings by part of a guest name and keeps the search across status tabs', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings');
    const name = await browser.evaluate(async () => {
      const rows = (await (await fetch('/api/bookings')).json()) as { guest_name: string }[];
      return rows.find((r) => r.guest_name.trim().split(/\s+/)[0].length >= 3)?.guest_name.trim() ?? '';
    });
    expect(name).not.toBe('');
    const word = name.split(/\s+/)[0].toLowerCase();

    await screen.getByRole('searchbox', 'Search bookings').fill(word);
    await expect(browser).toHaveURL(new RegExp(`[?&]q=${encodeURIComponent(word)}`), SLOW);
    await expect(screen.getByText(name).first()).toBeVisible(SLOW);

    await screen.getByRole('navigation', { name: 'Tabs' }).getByRole('link', { name: 'Completed' }).tap();
    await expect(browser).toHaveURL(new RegExp(`status=completed.*q=${encodeURIComponent(word)}|q=${encodeURIComponent(word)}.*status=completed`), SLOW);
    await expect(screen.getByRole('searchbox', 'Search bookings')).toHaveValue(word);
  });

  test('matches every word in any order across columns', async ({ app, screen, browser }) => {
    await app.open('/admin/bookings');
    const name = await browser.evaluate(async () => {
      const rows = (await (await fetch('/api/bookings')).json()) as { guest_name: string }[];
      return rows.find((r) => r.guest_name.trim().split(/\s+/).length >= 2)?.guest_name.trim() ?? '';
    });
    test.skip(name === '', 'needs a guest with a two-word name');
    const [first, ...rest] = name.split(/\s+/);
    const reversed = `${rest[rest.length - 1].slice(0, 3)} ${first.slice(0, 3)}`.toLowerCase();

    await screen.getByRole('searchbox', 'Search bookings').fill(reversed);
    await expect(screen.getByText(name).first()).toBeVisible(SLOW);
  });

  test('shows a clear-search empty state when nothing matches', async ({ app, screen, browser }) => {
    for (const [path, label, noun] of [
      ['/admin/bookings', 'Search bookings', 'bookings'],
      ['/admin/units', 'Search units', 'units'],
      ['/admin/residences', 'Search residences', 'residences'],
      ['/admin/logs', 'Search logs', 'logs'],
      ['/admin/facebook', 'Search Facebook posts', 'posts'],
    ] as const) {
      await app.open(path);
      await screen.getByRole('searchbox', label).fill('zzqx norecord');
      await expect(screen.getByText(`No ${noun} match "zzqx norecord"`)).toBeVisible(SLOW);
      await screen.getByRole('link', { name: 'Clear search' }).tap();
      await expect(browser).not.toHaveURL(/[?&]q=/, SLOW);
      await expect(screen.getByRole('searchbox', label)).toHaveValue('');
    }
  });
});
