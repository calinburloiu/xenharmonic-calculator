import { defineConfig, devices } from '@playwright/test';

// Not the default port of `vite preview`, so that a preview that is already running is neither tested nor in the way
const PORT = 4174;
const URL = `http://localhost:${PORT}/xenharmonic-calculator/`;

export default defineConfig({
  testDir: 'tests/e2e',
  // Playwright empties this folder at every start, and the results of the iPhone app are in test-results/ios
  outputDir: 'test-results/e2e',
  fullyParallel: true, // so that CI can split the tests evenly
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: URL,
    // In WebKit on a Mac, a run with traces leaves some 20 GB in the kernel until the next restart
    trace: process.env.CI ? 'retain-on-failure' : 'off',
    reducedMotion: 'reduce', // while a sheet slides in, a click can miss its button
  },
  projects: [
    { name: 'chromium-phone', use: devices['Pixel 7'] },
    { name: 'webkit-phone', use: devices['iPhone 15'] },
    { name: 'chromium-desktop', use: devices['Desktop Chrome'] },
    { name: 'firefox-desktop', use: devices['Desktop Firefox'] },
  ],
  webServer: {
    command: `npx vite preview --port ${PORT} --strictPort`,
    url: URL,
  },
});
