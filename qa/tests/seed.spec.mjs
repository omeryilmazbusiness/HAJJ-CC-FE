// Seed for the Playwright planner / generator agents: every generated test starts from here.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const fake = fs.readFileSync(new URL('../mcp/fake-camera.js', import.meta.url), 'utf8');

test.describe('HAJJ 360 seed', () => {
  test('seed', async ({ page }) => {
    await page.addInitScript(fake);
    await page.goto('/report');
    await expect(page.getByRole('heading', { name: /report a problem/i })).toBeVisible();
  });
});
