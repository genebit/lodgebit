import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

describe('public site', () => {
  test('lists published residences on the index page', async ({ app, screen, browser }) => {
    await app.open('/');

    await expect(screen.getByRole('heading', { name: 'Places to stay', level: 1 })).toBeVisible();
    await expect(browser.locator('a[href^="/r/"]').first()).toBeVisible();
  });

  test('renders a residence page in the light theme with its availability calendar', async ({ app, screen, browser }) => {
    await app.open('/');
    const href = await browser.locator('a[href^="/r/"]').first().getAttribute('href');
    await app.open(href ?? '/');

    await expect(screen.getByRole('heading', { name: 'Check the dates' })).toBeAttached();
    await expect(browser.locator('#bookings [data-state]').first()).toBeAttached();
    await expect(browser.locator('[data-astryx-theme][data-theme="light"]')).toBeAttached();
  });

  test('keeps the hero CTA text dark on its light button, even after the admin chose dark mode', async ({ app, browser }) => {
    await app.open('/');
    await browser.evaluate(() => {
      localStorage.setItem('theme', 'dark');
      return null;
    });
    const href = await browser.locator('a[href^="/r/"]').first().getAttribute('href');
    await app.open(href ?? '/');

    const color = await browser.evaluate(
      () => getComputedStyle(document.querySelector('#hero a[href="#bookings"]')!).color,
    );
    expect(color).toBe('rgb(15, 42, 46)');
  });

  test('opens and closes the unit photo viewer', async ({ app, screen, browser }) => {
    await app.open('/');
    const href = await browser.locator('a[href^="/r/"]').first().getAttribute('href');
    await app.open(href ?? '/');

    const viewPhotos = screen.getByRole('button', { name: /^View photos/ }).first();
    if ((await viewPhotos.count()) === 0) return; // no unit has photos yet
    await viewPhotos.click();

    await expect(screen.getByRole('dialog')).toBeVisible();
    await expect(screen.getByRole('button', { name: 'Close photos' })).toBeFocused();
    await screen.getByRole('button', { name: 'Close photos' }).click();
    await expect(screen.getByRole('dialog')).toHaveCount(0);
  });
});
