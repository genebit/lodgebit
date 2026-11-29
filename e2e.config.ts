import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

// e2e reads CI the same way: unset, '', '0', and 'false' mean a local run.
const ci = !['', '0', 'false'].includes(process.env.CI?.trim().toLowerCase() ?? '');

export default {
  targets: [{
    engine: web(),
    app: {
      url: 'http://localhost:3000',
      // Next.js: the dev server here, or one you already started on that port.
      // CI serves the production build: run `pnpm run build` before `e2e run`.
      command: ci
        ? { executable: 'pnpm', args: ['run', 'start'] }
        : { executable: 'pnpm', args: ['run', 'dev'], reuseExisting: true },
    },
  }],
} satisfies E2EConfig;
