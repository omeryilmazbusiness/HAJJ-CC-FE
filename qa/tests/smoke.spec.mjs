// Fast, fixed smoke test of the main pilgrim flow and the staff sign-in. Runs in about a minute.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
const fake = fs.readFileSync(new URL('../mcp/fake-camera.js', import.meta.url), 'utf8');

test('pilgrim can report AC not working with a photo', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.addInitScript(fake);
  await page.goto('/report');
  await expect(page.getByText(/Tent 10/)).toBeVisible();
  await page.getByRole('button', { name: /AC not working/i }).click();
  await page.locator('.shutter, [aria-label*="photo" i], [aria-label*="Take" i]').first().click();
  await page.getByRole('button', { name: /send report/i }).click();
  await expect(page.getByText(/QMS-[A-Z0-9]{4}/)).toBeVisible({ timeout: 30_000 });
});

test('staff sign-in screen lists the roles', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.goto('/qms/');
  await expect(page.getByText('Dr. Hisham A.').first()).toBeVisible();
});
