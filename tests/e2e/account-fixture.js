import { test as base, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

// Replace the network boundary only in this browser context. Never contact live accounts.
export const test = base.extend({
  context: async ({ context }, runTest) => {
    await context.route('**/src/lib/cloud.js*', route => route.fulfill({
      contentType: 'application/javascript',
      path: fileURLToPath(new URL('./fixture-client.js', import.meta.url)),
    }));
    await runTest(context);
  },
});

export { expect };
