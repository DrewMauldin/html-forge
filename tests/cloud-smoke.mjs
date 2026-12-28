// Opt-in. Exercises a random temporary object, never an existing project.
import { randomBytes, randomUUID } from 'node:crypto'
import { strict as assert } from 'node:assert'
const url = process.env.FORGE_API
if (!url) throw Error('Set FORGE_API to the htmlforge function URL')
const secret = () => randomBytes(32).toString('base64url')
const doc = randomUUID(),
  read = secret(),
  edit = secret(),
  payload = randomBytes(64).toString('base64')
const call = async (op, extra = {}) => {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Origin: 'https://htmlforge.drewsdigest.com' },
    body: JSON.stringify({ op, doc, read, edit, ...extra }),
  })
  const obj = await r.json()
  if (r.status !== obj.status) throw Error('Unexpected gateway response ' + r.status)
  return obj
}
let rev
try {
  const created = await call('create', { payload })
  assert.equal(created.status, 200)
  rev = created.revision
  assert.equal(rev, 1)
  assert.equal((await call('load', { read: secret() })).status, 404)
  assert.equal((await call('load', { edit: undefined })).payload, payload)
  assert.equal((await call('save', { rev, edit: undefined, payload })).status, 403)
  assert.equal((await call('save', { rev, edit: secret(), payload })).status, 404)
  assert.equal((await call('delete', { rev, edit: secret() })).status, 404)
  const saved = await call('save', { rev, payload })
  assert.equal(saved.status, 200)
  rev = saved.revision
  assert.equal(rev, 2)
  assert.equal((await call('save', { rev: 1, payload })).status, 409)
  assert.equal((await call('delete', { rev: 1 })).status, 409)
} finally {
  if (rev) assert.equal((await call('delete', { rev })).status, 200)
}
assert.equal((await call('load')).status, 404)
console.log('PASS create, read-only access, wrong keys, update, conflicts, delete and removal')
