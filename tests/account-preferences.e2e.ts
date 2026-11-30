import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

// The account page (avatar, theme, text size, page background). Every choice saves through
// PATCH /api/account/preferences; the tests mock it, so nothing is written to the live database
// (the admin layout still reads the saved row, read-only).
const PREFERENCES_API = { method: 'PATCH', url: '**/api/account/preferences' } as const;

describe('account preferences', { session: 'admin' }, () => {
  test('opens the account page from the account menu', async ({ app, screen, browser }) => {
    await app.open('/admin/dashboard');

    await screen.getByRole('button', 'Account menu').tap();
    await screen.getByRole('menuitem', { name: /^Account/ }).tap();

    await expect(browser).toHaveURL('/admin/account', { timeout: 30_000 });
    await expect(screen.getByRole('heading', { name: 'Account', level: 1 })).toBeVisible();
  });

  test('applies the chosen text size to the app', async ({ app, screen, browser }) => {
    await browser.route(PREFERENCES_API, (route) => route.fulfill({ json: {} }));
    await app.open('/admin/account');

    await screen.getByRole('radio', 'Large text').check();

    await expect(screen.getByRole('radio', 'Large text')).toBeChecked();
    await expect(browser.locator('html')).toHaveAttribute('data-text-size', 'large');
  });

  test('applies the chosen page background to the frame', async ({ app, screen, browser }) => {
    await browser.route(PREFERENCES_API, (route) => route.fulfill({ json: {} }));
    await app.open('/admin/account');

    await screen.getByRole('radio', 'Sage background').check();

    await expect(browser.locator('html')).toHaveAttribute('data-page-bg', 'sage');
  });

  test('switches to the light theme', async ({ app, screen, browser }) => {
    await browser.route(PREFERENCES_API, (route) => route.fulfill({ json: {} }));
    await app.open('/admin/account');

    await screen.getByRole('radio', { name: /^Light theme/ }).check();

    await expect(browser.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  // Regression: the server rendered dark until hydration, so light-mode admins saw a dark
  // flash after the preloader. The mode on screen is mirrored into the lb-theme cookie, and the
  // next page's server HTML must already be in that mode (both directions).
  test('server-renders the next page in the chosen theme', async ({ app, screen, browser }) => {
    await browser.route(PREFERENCES_API, (route) => route.fulfill({ json: {} }));
    await app.open('/admin/account');
    const serverTheme = () =>
      browser.evaluate(async () => {
        const html = await (await fetch('/admin/dashboard')).text();
        return /<html[^>]*data-theme="(light|dark)"/.exec(html)?.[1] ?? 'none';
      });

    await screen.getByRole('radio', { name: /^Dark theme/ }).check();
    await expect(browser.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await serverTheme()).toBe('dark');

    await screen.getByRole('radio', { name: /^Light theme/ }).check();
    await expect(browser.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await serverTheme()).toBe('light');
  });

  test('picks an avatar from the chosen style', async ({ app, screen, browser }) => {
    await browser.route(PREFERENCES_API, (route) => route.fulfill({ json: {} }));
    await app.open('/admin/account');

    await screen.getByRole('radio', 'Moods').check();
    await screen.getByRole('radio', 'Moods avatar 3').check();

    await expect(screen.getByRole('radio', 'Moods avatar 3')).toBeChecked();
    await expect(screen.getByText('Moods, chosen by you')).toBeVisible();
  });

  test('undoes a change when saving fails', async ({ app, screen, browser }) => {
    await browser.route(PREFERENCES_API, (route) => route.fulfill({ status: 500, json: { error: 'boom' } }));
    await app.open('/admin/account');

    // tap, not check: the radio is expected to end up unchecked again.
    await screen.getByRole('radio', 'Extra large text').tap();

    // The toast's text, plus a copy in the live region announcing it: take the visible one.
    await expect(screen.getByText("Couldn't save your preference. Please try again.").first()).toBeVisible();
    await expect(screen.getByRole('radio', 'Extra large text')).not.toBeChecked();
  });
});
