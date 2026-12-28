import { createReadStream } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { test, expect } from '@playwright/test'

const here = dirname(fileURLToPath(import.meta.url))
const fixture = (name) => join(here, '..', 'test-fixtures', name)

async function loadDeck(page, name = 'slides.html') {
  await page.locator('#file-input').setInputFiles(fixture(name))
  await expect(page.locator('#file-name')).toContainText(name)
}

async function streamToText(stream) {
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks).toString('utf8')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('opens with a clear, private-by-default editor shell', async ({ page }) => {
  await expect(page).toHaveTitle(/HTML Forge/)
  await expect(
    page.frameLocator('#editor-frame').getByRole('heading', { name: 'The Dolomites' }),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open HTML file' })).toBeVisible()
  await expect(page.getByText(/Local only/)).toBeVisible()
  await expect(page.locator('link[href*="fonts.googleapis.com"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Open help' })).toHaveAccessibleName('Open help')
  await expect(page.getByRole('status')).toHaveText('5 slides ready')
})

test('detects slides and navigates without changing the saved source', async ({ page }) => {
  await loadDeck(page)
  await expect(page.locator('#save-state')).toContainText('3 slides')
  await expect(page.getByRole('button', { name: /Slide 1: Opening/ })).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: /Slide 2: Second idea/ }).click()
  await expect(page.getByRole('button', { name: /Slide 2: Second idea/ })).toHaveAttribute(
    'aria-current',
    'true',
  )

  const frame = page.frameLocator('#editor-frame')
  await expect(frame.getByRole('heading', { name: 'Second idea' })).toBeVisible()
  await expect(frame.getByRole('heading', { name: 'First idea' })).toBeHidden()
})

test('edits text, records history, and exports clean HTML', async ({ page }) => {
  await loadDeck(page)
  await page.getByRole('button', { name: 'Text mode' }).click()

  const title = page.frameLocator('#editor-frame').locator('h1')
  await expect(title).toHaveText('First idea')
  await title.click()
  await title.fill('A sharper opening')
  await title.press('Tab')

  await expect(page.locator('#save-state')).toContainText('Unsaved changes')
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()

  const downloadPromise = page.waitForEvent('download')
  await page.locator('#export').click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const download = await downloadPromise
  const exported = await streamToText(await download.createReadStream())

  expect(exported).toContain('A sharper opening')
  expect(exported).not.toContain('__hf')
  expect(exported).not.toContain('contenteditable')
})

test('uses the inspector for content, typography, structure, and undo', async ({ page }) => {
  await loadDeck(page)
  const frame = page.frameLocator('#editor-frame')
  await frame.getByText('Change this text visually.').click()

  const textField = page.getByLabel('Text content')
  await expect(textField).toHaveValue('Change this text visually.')
  await textField.fill('Edited with the inspector.')
  await textField.press('Tab')

  const fontSize = page.getByLabel('Font size')
  await fontSize.fill('36')
  await fontSize.press('Tab')
  await expect(frame.getByText('Edited with the inspector.')).toHaveAttribute('style', /font-size:\s*36px/)

  await page.getByRole('button', { name: 'Duplicate element' }).click()
  await expect(frame.getByText('Edited with the inspector.')).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(frame.getByText('Edited with the inspector.')).toHaveCount(1)
})

test('moves an element by drag without reflowing sibling content', async ({ page }) => {
  await loadDeck(page)
  await page.getByRole('button', { name: 'Move mode' }).click()
  const title = page.frameLocator('#editor-frame').locator('h1')
  await title.dispatchEvent('pointerdown', { clientX: 100, clientY: 100, pointerId: 1, button: 0 })
  await title.dispatchEvent('pointermove', { clientX: 130, clientY: 120, pointerId: 1, buttons: 1 })
  await title.dispatchEvent('pointerup', { clientX: 130, clientY: 120, pointerId: 1, button: 0 })
  await expect(title).toHaveAttribute('style', /translate\(30px, 20px\)/)
  await expect(page.locator('#save-state')).toContainText('Unsaved changes')
})

test('never omits pending source edits when saving', async ({ page }) => {
  await loadDeck(page)
  await page.getByRole('button', { name: 'Code view' }).click()
  const code = page.getByLabel('HTML source')
  await code.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('<!doctype html><h1>Saved from source</h1>')
  await expect(page.locator('#save-state')).toContainText('Source changes pending')

  const downloadPromise = page.waitForEvent('download')
  await page.locator('#export').click()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const exported = await streamToText(await (await downloadPromise).createReadStream())
  expect(exported).toContain('Saved from source')
})

test('runs document scripts only in an opaque isolated preview', async ({ page }) => {
  await loadDeck(page, 'hostile.html')
  await expect(page.locator('body')).not.toHaveAttribute('data-preview-escaped', 'yes')
  await expect(page.frameLocator('#editor-frame').locator('body')).not.toHaveAttribute(
    'data-script-ran',
    'yes',
  )

  await page.getByRole('button', { name: 'Run interactive preview' }).click()
  const dialog = page.getByRole('dialog', { name: 'Interactive preview' })
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('iframe')).toHaveAttribute('sandbox', 'allow-scripts')
  await expect(page.locator('body')).not.toHaveAttribute('data-preview-escaped', 'yes')
})

test('recovers the current local draft after a reload', async ({ page }) => {
  await loadDeck(page)
  await page.getByRole('button', { name: 'Text mode' }).click()
  const title = page.frameLocator('#editor-frame').locator('h1')
  await title.click()
  await title.fill('Recovered opening')
  await title.press('Tab')
  await page.reload()

  await expect(page.locator('#recovery')).toBeVisible()
  await page.getByRole('button', { name: 'Recover draft' }).click()
  await expect(
    page.frameLocator('#editor-frame').getByRole('heading', { name: 'Recovered opening' }),
  ).toBeVisible()
})

test('changes the canvas preset and zoom without altering the deck', async ({ page }) => {
  await loadDeck(page)
  const canvas = page.locator('#canvas-frame-wrap')

  await page.getByLabel('Canvas size').selectOption('4:3')
  await expect(canvas).toHaveCSS('aspect-ratio', '4 / 3')

  await page.getByLabel('Canvas zoom').selectOption('0.5')
  await expect(canvas).toHaveCSS('width', '480px')

  await page.getByLabel('Canvas zoom').selectOption('fit')
  await expect(canvas).toHaveAttribute('data-zoom', 'fit')
  await expect(page.locator('#save-state')).toContainText('3 slides ready')
})

test('keeps the shell free of horizontal overflow at supported widths', async ({ page }) => {
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await page.reload()
    const metrics = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }))
    expect(metrics.document).toBeLessThanOrEqual(metrics.viewport)
    expect(metrics.body).toBeLessThanOrEqual(metrics.viewport)
  }

  await page.setViewportSize({ width: 320, height: 800 })
  await page.locator('#railBtn').click()
  await expect(page.getByRole('button', { name: 'Open HTML file' })).toBeVisible()
  await page.locator('#shade').click({ position: { x: 300, y: 200 } })
  await expect(page.getByRole('button', { name: 'Open slides' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open inspector' })).toBeVisible()
})

test('has no page or console errors through the core workflow', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await loadDeck(page)
  await page.getByRole('button', { name: /Slide 2: Second idea/ }).click()
  await page.getByRole('button', { name: 'Split view' }).click()
  await page.getByRole('button', { name: 'Preview view' }).click()
  expect(errors).toEqual([])
})

test('uses a labelled native help dialog with a keyboard-close path', async ({ page }) => {
  await page.getByRole('button', { name: 'Open help' }).click()
  const help = page.getByRole('dialog', { name: 'How HTML Forge works' })
  await expect(help).toBeVisible()
  await expect(help.getByRole('button', { name: 'Close help' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(help).toBeHidden()
})
