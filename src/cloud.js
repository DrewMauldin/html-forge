const base64 = (bytes) => {
  let out = ''
  for (let i = 0; i < bytes.length; i += 16384) out += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return btoa(out)
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
const random = (n) => crypto.getRandomValues(new Uint8Array(n))
const key = () => base64(random(32)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
export const fresh = () => ({ doc: crypto.randomUUID(), read: key(), edit: key(), key: key(), rev: 0 })
export const link = (c, edit) =>
  'https://htmlforge.drewsdigest.com/#forge=' + [c.doc, c.read, c.key, ...(edit ? [c.edit] : [])].join('.')
export function parse(fragment) {
  const list = fragment.slice(7).split('.')
  const [doc, read, key, edit] = list
  if (
    !/^#forge=/.test(fragment) ||
    !/^([a-f\d-]){36}$/.test(doc) ||
    ![3, 4].includes(list.length) ||
    list.slice(1).some((k) => !/^[a-zA-Z0-9_-]{43}$/.test(k))
  )
    throw Error('This link is incomplete.')
  return { doc, read, key, edit }
}
const importKey = (c) =>
  crypto.subtle.importKey('raw', bytes(c.key), 'AES-GCM', false, ['encrypt', 'decrypt'])
const params = (c, iv) => ({
  name: 'AES-GCM',
  iv,
  additionalData: new TextEncoder().encode('forge2:' + c.doc),
})
async function crypt(c, data) {
  const iv = random(12)
  const text = new TextEncoder().encode(JSON.stringify(data))
  const cipher = await crypto.subtle.encrypt(params(c, iv), await importKey(c), text)
  const all = new Uint8Array(12 + cipher.byteLength)
  all.set(iv)
  all.set(new Uint8Array(cipher), 12)
  const encoded = base64(all)
  if (encoded.length > 4200000)
    throw Error('Cloud copies support up to 3 MB. Export this file locally or use smaller images.')
  return encoded
}
export async function remote(c, op, data) {
  const { doc, read, edit, rev } = c
  const payload = data ? await crypt(c, data) : undefined
  const r = await fetch(API, {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ doc, read, edit, op, rev, payload }),
    signal: AbortSignal.timeout(25000),
  })
  if (!r.ok)
    throw Error(
      {
        403: 'This link cannot edit the cloud copy.',
        404: 'Link invalid, deleted or expired.',
        409: 'A newer revision exists. Reopen the link in a new tab or save a separate copy.',
        413: 'The document is too large. Export locally.',
        429: 'Hourly limit reached. Try again later.',
        507: 'Cloud space is full. Export locally.',
      }[r.status] || 'Cloud unavailable. Please keep a local copy.',
    )
  const result = await r.json()
  if (op === 'load') {
    const code = bytes(result.payload)
    const plain = await crypto.subtle.decrypt(
      params(c, code.slice(0, 12)),
      await importKey(c),
      code.slice(12),
    )
    const saved = JSON.parse(new TextDecoder().decode(plain))
    if (typeof saved.html !== 'string' || typeof saved.name !== 'string') throw Error('Invalid document.')
    Object.assign(c, { rev: result.revision, expires: result.expires })
    return saved
  }
  if (op !== 'delete') Object.assign(c, { rev: result.revision, expires: result.expires })
}
