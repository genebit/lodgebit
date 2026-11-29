import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

// e2e reads CI the same way: unset, '', '0', and 'false' mean a local run.
const ci = !['', '0', 'false'].includes(process.env.CI?.trim().toLowerCase() ?? '');

export default {
  targets: [{
    // Phone-sized viewport: Lodgebit's admins work primarily from small devices.
    engine: web({ viewport: { width: 390, height: 844 } }),
    app: {
      url: 'http://localhost:3000',
      // Next.js: the dev server here, or one you already started on that port.
      // CI serves the production build: run `pnpm run build` before `e2e run`.
      command: ci
        ? { executable: 'pnpm', args: ['run', 'start'] }
        : { executable: 'pnpm', args: ['run', 'dev'], reuseExisting: true },
    },
  }],
  // Admin tests sign in with a real `admins` row. Provide it per run:
  //   E2E_USER_ADMIN_USERNAME=you@example.com E2E_USER_ADMIN_PASSWORD=... pnpm test:e2e
  // The password is read at fill time, so commands that don't sign in work without it.
  credentials: {
    admin: {
      username: process.env.E2E_USER_ADMIN_USERNAME ?? '',
      password: () => process.env.E2E_USER_ADMIN_PASSWORD ?? '',
    },
  },
} satisfies E2EConfig;
