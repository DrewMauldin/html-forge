import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const canvas = (page) => page.frameLocator('#editor-frame')
const modal = (page) => page.locator('#modal')
const download = async (page, button) => {
  await page.locator('#export').click()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: button, exact: true }).click()
  const d = await pending
  return readFile(await d.path(), 'utf8')
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(canvas(page).locator('h1')).toHaveText('The Dolomites')
})
test('single-file edition works offline including image assets, editor and clean source export', async ({
  page,
  context,
}) => {
  await context.setOffline(true)
  await page.goto('file://' + resolve('index.html'))
  const title = canvas(page).locator('h1')
  await expect(title).toHaveText('The Dolomites')
  expect(
    await canvas(page)
      .locator('.photo')
      .first()
      .evaluate((i) => i.naturalWidth),
  ).toBeGreaterThan(1000)
  await page.locator('#content').fill('On the trail')
  await page.locator('[data-view="split"]').click()
  await expect(page.locator('.cm-content')).toContainText('forge-asset://')
  const text = await download(page, 'Download HTML')
  expect(text).toContain('On the trail')
  expect(text).toContain('data:image/webp;base64,')
  expect(text).not.toMatch(/forge-asset:|blob:|contenteditable|Content-Security-Policy/)
})
test('slideshow export opens and navigates without the editor', async ({ page }) => {
  const text = await download(page, 'Download slideshow')
  await page.setContent(text)
  await expect(page.frameLocator('iframe').locator('h1')).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('nav span')).toHaveText('2 / 5')
  await expect(page.frameLocator('iframe').locator('h2')).toBeVisible()
  await page.keyboard.press('End')
  await expect(page.frameLocator('iframe').locator('h2')).toHaveText('The long way home')
})
test('create, reorder and undo a slide then use layers and notes', async ({ page }) => {
  await page.locator('#add').click()
  await page.getByRole('button', { name: 'Title and body' }).click()
  await expect(page.locator('.tile')).toHaveCount(6)
  await expect(canvas(page).getByText('New idea')).toBeVisible()
  await page.locator('#notes').click()
  await page.locator('#editValue').fill('Example note')
  await page.locator('#ok').click()
  await page.locator('.thumb.active .more').click({ force: true })
  await page.locator('#menu').getByText('Move down').click()
  await expect(page.locator('#pageNo')).toHaveText('3 / 6')
  await page.locator('#undo').click()
  await expect(page.locator('.thumb').nth(1).locator('.tile')).toHaveAttribute('title', 'New idea')
  await page.locator('.tile').nth(1).click()
  await page.locator('[data-left="layers"]').click()
  await page.locator('#layers').getByText('New idea').click()
  await expect(page.locator('#content')).toHaveValue('New idea')
  const text = await download(page, 'Download HTML')
  expect(text).toContain('data-notes="Example note"')
})
test('resize, insert and save a local restore point', async ({ page }) => {
  const b = await page.locator('#box b').last().boundingBox()
  await page.mouse.move(b.x + 3, b.y + 3)
  await page.mouse.down()
  await page.mouse.move(b.x - 65, b.y + 5, { steps: 6 })
  await page.mouse.up()
  await expect(canvas(page).locator('h1')).toHaveAttribute('style', /font-size/)
  await page.locator('#insert').click()
  await page.locator('#menu').getByText('Paragraph').click()
  await page.locator('#content').fill('Snapshot example')
  await page.locator('#history').click()
  await page.locator('#snap').click()
  await expect(modal(page).getByText('Restore')).toBeVisible()
  await page.locator('#close').click()
  await page.locator('#content').fill('Later edit')
  await page.locator('#history').click()
  await modal(page).getByText('Restore').click()
  await page.locator('#ok').click()
  await expect(canvas(page).getByText('Snapshot example')).toBeVisible()
})
test('mobile drawers, tablet preset, speaker view and navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#railBtn').click()
  await page.locator('.tile').nth(3).click()
  await expect(page.locator('#rail')).toBeHidden()
  await page.locator('#inspBtn').click()
  await expect(page.locator('#pageTitle')).toHaveValue('Alpine Journal')
  await page.locator('#shade').click({ position: { x: 10, y: 150 } })
  await page.locator('#preset').selectOption('Tablet')
  await expect(page.locator('#editor-frame')).toHaveCSS('width', '768px')
  await page.locator('#present').click()
  await expect(page.locator('#counter')).toHaveText('4 / 5')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#counter')).toHaveText('5 / 5')
  await page.keyboard.press('Escape')
  await expect(page.locator('#show')).toBeHidden()
})
test('no external requests on import or visual edits and script survives clean export', async ({ page }) => {
  const requests = []
  const blocked = []
  page.on('requestfailed', (r) => {
    if (r.url().startsWith('https://example.org') && r.failure()?.errorText === 'csp') blocked.push(r.url())
  })
  await page.route('https://example.org/**', (r) => {
    requests.push(r.request().url())
    return r.abort()
  })
  await page
    .locator('#file-input')
    .setInputFiles({
      name: 'external.html',
      mimeType: 'text/html',
      buffer: Buffer.from(
        '<!doctype html><html><head><link rel="stylesheet" href="https://example.org/test.css"></head><body><h1>Imported</h1><img src="https://example.org/test.png"><script>document.body.id="ran"</script></body></html>',
      ),
    })
  await canvas(page).locator('h1').click()
  await page.locator('#content').fill('Saved safely')
  const text = await download(page, 'Download HTML')
  expect(text).toContain('Saved safely')
  expect(text).toContain('https://example.org/test.css')
  expect(text).toContain('<script>document.body.id="ran"</script>')
  expect(requests).toEqual([])
  expect(blocked).toEqual(
    expect.arrayContaining(['https://example.org/test.css', 'https://example.org/test.png']),
  )
})
test('split source takes priority and visual edits preserve scripts', async ({ page }) => {
  await page.locator('[data-view="split"]').click()
  await page.locator('.cm-content').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('<h1>From code</h1><script>console.log("ok")</script>')
  await expect(page.locator('#visual')).toHaveAttribute('inert', '')
  await page.locator('#apply').click()
  await expect(canvas(page).locator('h1')).toHaveText('From code')
  await expect(page.locator('#visual')).not.toHaveAttribute('inert', '')
  await page.locator('[data-view="visual"]').click()
  await canvas(page).locator('h1').click()
  await page.locator('#content').fill('From the editor')
  const result = await download(page, 'Download HTML')
  expect(result).toContain('From the editor')
  expect(result).toContain('<script>console.log("ok")</script>')
})
