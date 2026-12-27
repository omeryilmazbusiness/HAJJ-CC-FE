// Deterministic tests: the ones agents generate (tests/generated) plus the hand-written smoke test.
// Run: npm test   ·   watch live: npm run ui   ·   report: npm run show
import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
const cfgFile = new URL(fs.existsSync(new URL('./config.json', import.meta.url)) ? './config.json' : './config.example.json', import.meta.url);
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
const out = process.env.RUN_DIR || 'runs/latest';

export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 8_000 },
  retries: process.env.CI ? 1 : 0,
  workers: 1, // the flow is shared data: run in order
  outputDir: out + '/test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: out + '/playwright-report', open: 'never' }],
    ['junit', { outputFile: out + '/playwright-junit.xml' }],
    ['json', { outputFile: out + '/playwright.json' }],
  ],
  use: {
    baseURL: process.env.BASE_URL || cfg.baseUrl,
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'en-US',
  },
  projects: [
    { name: 'phone', use: { ...devices['iPhone 15'], browserName: 'chromium' }, testIgnore: /(staff|gpm|manager|desktop)/ },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } }, testMatch: /(staff|gpm|manager|desktop|smoke)[^/]*\.spec\.m?[jt]s$/ },
  ],
});
