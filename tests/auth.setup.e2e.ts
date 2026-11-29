import { test } from '@e2e-dev/web';
import { expect, credentials } from 'e2e';

// Signs in once with the `admin` credential (see e2e.config.ts) and saves the session
// for every test that declares `session: 'admin'`.
test.setup('authenticate as admin', { sessions: ['admin'] }, async ({ app, screen, session, browser }) => {
  const admin = credentials.user('admin');
  await app.open('/admin/login');
  await screen.getByRole('textbox', 'Email Required').fill(admin.username);
  await screen.getByLabel('Password Required').fill(admin.password);
  await screen.getByRole('button', { name: 'Sign In', exact: true }).tap();

  // The first dashboard render compiles on the dev server and can take several seconds.
  await expect(browser).toHaveURL('/admin/dashboard', { timeout: 30_000 });
  await session.save('admin');
});
