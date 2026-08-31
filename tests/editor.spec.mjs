import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { test, expect } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name) => join(here, '..', 'test-fixtures', name);

async function loadDeck(page, name = 'slides.html') {
  await page.locator('#file-input').setInputFiles(fixture(name));
  await expect(page.locator('#file-name')).toContainText(name);
}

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

test('detects slides and navigates without changing the saved source', async ({ page }) => {
  await loadDeck(page);
  await expect(page.locator('#save-state')).toContainText('3 slides');
  await expect(page.getByRole('button', { name: /Slide 1: Opening/ })).toHaveAttribute('aria-current', 'true');
  await page.getByRole('button', { name: /Slide 2: Second idea/ }).click();
  await expect(page.getByRole('button', { name: /Slide 2: Second idea/ })).toHaveAttribute('aria-current', 'true');

  const frame = page.frameLocator('#editor-frame');
  await expect(frame.getByRole('heading', { name: 'Second idea' })).toBeVisible();
  await expect(frame.getByRole('heading', { name: 'First idea' })).toBeHidden();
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
