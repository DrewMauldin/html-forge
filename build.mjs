import { build } from 'esbuild'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import * as shapes from 'lucide'
const src = (p) => readFileSync(p, 'utf8'),
  data = (p) => readFileSync(p).toString('base64')
const icons = {}
for (const name of src('src/icons.txt').trim().split(/\s+/)) {
  if (!shapes[name]) throw Error(name)
  icons[name] = shapes[name]
    .map(
      ([tag, attributes]) =>
        `<${tag} ${Object.entries(attributes)
          .map(([k, v]) => k + '="' + v + '"')
          .join(' ')}/>`,
    )
    .join('')
}
const js = (
  await build({
    entryPoints: ['src/app.js'],
    bundle: true,
    write: false,
    legalComments: 'inline',
    minify: true,
    target: 'es2022',
    define: {
      ICONS: JSON.stringify(icons),
      API: JSON.stringify(
        process.env.FORGE_API || 'https://oipazydhcnwlzzjtcqos.supabase.co/functions/v1/htmlforge',
      ),
    },
  })
).outputFiles[0].text
const safe = (t) => t.replace(/<\/script/gi, '<\\/script')
const licenses = [
  '@fontsource-variable/inter',
  'lucide',
  'codemirror',
  '@codemirror/lang-html',
  '@codemirror/theme-one-dark',
  '@lezer/common',
  '@marijn/find-cluster-break',
  'style-mod',
  'w3c-keyname',
  'crelt',
]
const notices = [
  ...new Set(
    licenses.map((l) =>
      ['LICENSE', 'LICENSE.txt', 'LICENSE.md', 'OFL.txt']
        .map((n) => 'node_modules/' + l + '/' + n)
        .filter(existsSync)
        .map(src)
        .join('\n'),
    ),
  ),
].join('\n\n')
const bundle = src('src/shell.html')
  .replace('/*css*/', () =>
    src('src/ui.css').replace(
      'FONT64',
      data('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
    ),
  )
  .replace(
    '<!--bundle-->',
    () => `<script id="notices" type="text/plain">${safe(notices).replace(/[ \t]+$/gm, '')}</script>
<script id="schema" type="text/plain">${safe(src('supabase/migrations/20261228003000_htmlforge.sql'))}</script>
<script id="edge" type="text/plain">${safe(src('supabase/functions/htmlforge/index.ts'))}</script>
<script id="photos" type="application/json">${JSON.stringify([0, 1, 2].map((i) => 'data:image/webp;base64,' + data('src/assets/' + i + '.webp')))}</script>
<script>${safe(js)}</script>`,
  )
writeFileSync('index.html', bundle)
console.log('Built index.html', Buffer.byteLength(bundle), 'bytes')
