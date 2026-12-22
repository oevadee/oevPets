import { defineConfig } from '@playwright/test';

/** Needs the local Supabase (`pnpm db:start`) and a build (`pnpm --filter @oevpets/web build`). */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
  webServer: { command: 'pnpm start --port 3100', url: 'http://localhost:3100/sign-in', reuseExistingServer: !process.env.CI },
});
