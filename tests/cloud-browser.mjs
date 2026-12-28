// Explicit opt-in production integration test. Only synthetic content is saved.
import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
const origin = process.env.FORGE_SITE
if (!origin) throw Error('Set FORGE_SITE to the editor origin to run this test.')
const run = async () => {
  const start = () =>
    chromium.launch({
      args: process.env.PW_SINGLE ? ['--single-process', '--no-zygote', '--disable-gpu'] : [],
    })
  const browsers = await Promise.all([start(), start(), start()])
  try {
    const [owner, reader, writer] = await Promise.all(browsers.map((b) => b.newPage()))
    for (const p of [owner, reader, writer]) {
      p.setDefaultTimeout(16000)
      p.on('pageerror', (e) => console.warn('Browser error', e.name))
      p.on('response', (r) => {
        if (r.url().includes('/functions/v1/htmlforge')) console.log('Cloud HTTP', r.status())
      })
    }
    const toLocal = (uri) => origin + '/' + new URL(uri).hash
    const label = 'Private integration check ' + crypto.randomUUID()
    let sent = ''
    owner.on('request', (r) => {
      if (r.url().includes('/functions/v1/htmlforge')) sent = r.postData() || ''
    })
    await owner.goto(origin)
    await owner.locator('#content').fill(label)
    await owner.locator('#cloud').click()
    await owner.locator('#cloudSave').click()
    await owner.locator('#editLink').waitFor()
    const edit = await owner.locator('#editLink').inputValue(),
      view = await owner.locator('#viewLink').inputValue()
    const read = JSON.parse(sent)
    assert.equal(read.op, 'create')
    assert(!sent.includes(label) && !sent.includes(new URL(edit).hash.split('.')[2]))
    assert(!view.includes(read.edit))
    try {
      await reader.goto(toLocal(view))
      await reader.frameLocator('#editor-frame').getByText(label).waitFor()
      await reader.locator('#cloud').click()
      assert.equal(await reader.locator('#editLink').count(), 0)
      assert.equal(await reader.locator('#cloudSave').innerText(), 'Save as my own copy')
      await writer.goto(toLocal(edit))
      await writer.frameLocator('#editor-frame').getByText(label).waitFor()
      await owner.locator('#close').click()
      await owner.locator('#content').fill('Second revision')
      await owner.locator('#cloud').click()
      await owner.locator('#cloudSave').click()
      await owner.getByText(/Revision 2/).waitFor()
      await writer.locator('#cloud').click()
      await writer.locator('#cloudSave').click()
      await writer.getByText(/newer revision/).waitFor()
      console.log('PASS encrypted browser save, read link, edit link, update and conflict')
    } finally {
      await owner.locator('#removeCloud').click()
      await owner.locator('#ok').click()
      await owner.getByText('Cloud copy deleted').waitFor()
      console.log('PASS temporary test document deleted')
    }
  } finally {
    await Promise.all(browsers.map((b) => b.close()))
  }
}
run().catch((e) => {
  console.error(e.message.split('\n')[0].split('#')[0])
  process.exitCode = 1
})
