import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

describe('public site', () => {
  test('lists residences on the index page', async ({ app, screen }) => {
    await app.open('/');

    await expect(screen.getByRole('heading', { name: 'Lodgebit', level: 1 })).toBeVisible();
  });

  test('keeps the index title white on its dark banner', async ({ app, screen, browser }) => {
    await app.open('/');

    await expect(screen.getByRole('heading', { name: 'Lodgebit', level: 1 })).toBeVisible();
    const color = await browser.evaluate(() => getComputedStyle(document.querySelector('header h1')!).color);
    expect(color).toBe('rgb(255, 255, 255)');
  });

  test('renders a residence page in the light theme with its availability calendar', async ({ app, screen, browser }) => {
    await app.open('/');
    const firstResidence = browser.locator('a[href^="/r/"]').first();
    const href = await firstResidence.getAttribute('href');
    await app.open(href ?? '/');

    await expect(screen.getByRole('heading', { name: 'Booking Calendar' })).toBeVisible();
    await expect(browser.locator('[data-astryx-theme][data-theme="light"]')).toBeAttached();
  });
});
