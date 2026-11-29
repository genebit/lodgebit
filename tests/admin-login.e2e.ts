import { describe, test } from '@e2e-dev/web';
import { expect } from 'e2e';

describe('admin login', () => {
  test('redirects a signed-out visitor from the admin panel to the login page', async ({ app, browser }) => {
    await app.open('/admin/dashboard');

    await expect(browser).toHaveURL('/admin/login');
  });

  test('shows a validation error on each empty required field', async ({ app, screen }) => {
    await app.open('/admin/login');

    await screen.getByRole('button', { name: 'Sign In', exact: true }).tap();

    await expect(screen.getByText('Invalid email address')).toBeVisible();
    await expect(screen.getByText('Password must be at least 8 characters')).toBeVisible();
  });

  test('rejects a wrong password without leaving the login page', async ({ app, screen, browser }) => {
    await app.open('/admin/login');
    await screen.getByRole('textbox', 'Email Required').fill('nobody@example.test');
    await screen.getByLabel('Password Required').fill('not-the-password');

    await screen.getByRole('button', { name: 'Sign In', exact: true }).tap();

    await expect(screen.getByText('Invalid email or password')).toBeVisible();
    await expect(browser).toHaveURL('/admin/login');
  });
});
