import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('opens with a clear, private-by-default editor shell', async ({ page }) => {
  await expect(page).toHaveTitle(/HTML Forge/);
  await expect(page.getByRole('heading', { name: 'Shape the slide. Keep the source.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open HTML file' })).toBeVisible();
  await expect(page.getByText('Your file stays in this browser')).toBeVisible();
  await expect(page.locator('link[href*="fonts.googleapis.com"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open help' })).toHaveAccessibleName('Open help');
});

test('keeps every essential control reachable at 320 pixels', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.reload();
  const metrics = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth
  }));
  expect(metrics.document).toBeLessThanOrEqual(metrics.viewport);
  expect(metrics.body).toBeLessThanOrEqual(metrics.viewport);
  await expect(page.getByRole('button', { name: 'Open HTML file' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open slides' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open inspector' })).toBeVisible();
});

test('uses a labelled native help dialog with a keyboard-close path', async ({ page }) => {
  await page.getByRole('button', { name: 'Open help' }).click();
  const help = page.getByRole('dialog', { name: 'How HTML Forge works' });
  await expect(help).toBeVisible();
  await expect(help.getByRole('button', { name: 'Close help' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
});
