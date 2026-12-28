import { basicSetup, EditorView } from 'codemirror'
import { EditorState } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { html as language } from '@codemirror/lang-html'
import { openSearchPanel } from '@codemirror/search'
import { indentWithTab, undo, redo } from '@codemirror/commands'
import { keymap } from '@codemirror/view'
import { fresh, link, parse, remote } from './cloud.js'
import { template } from './templates.js'

const $ = (id) => document.getElementById(id),
  all = (q, root = document) => [...root.querySelectorAll(q)]
const esc = (s) =>
  String(s ?? '').replace(
    /[<>&"']/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (n) =>
  `<svg data-icon="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`
all('[data-i]').forEach((el) => (el.outerHTML = icon(el.dataset.i)))
const photos = JSON.parse($('photos').textContent)
const frame = $('editor-frame'),
  wrap = $('canvas-frame-wrap'),
  modal = $('modal'),
  menu = $('menu'),
  show = $('show'),
  body = document.body
const DRAFT = 'html-forge-session-draft-v1',
  MAX = 10 * 1024 * 1024
let name,
  source = '',
  fileHandle = null,
  dirty = false,
  changedCode = false,
  doc,
  slides = [],
  index = 0,
  view = 'visual',
  mode = 'select',
  tab = 'design',
  side = 'slides',
  zoom = 'fit',
  preset = '16:9',
  pageMode = false,
  cloud = null,
  offline = true,
  localId,
  ready = false,
  version = 0
let selected,
  editing,
  drag,
  history = [],
  cursor = 0,
  sheet,
  cm,
  assets = [],
  hover = null,
  scale = 1,
  winW,
  winH,
  saveTimer,
  thumbTimer,
  tid,
  loadId = 0,
  slideDrag = -1
let currentProject = 0,
  editingImage = false,
  stagedDraft = null,
  focusAfterLoad = null
const active = () => slides[index] || doc.body
const mobile = () => matchMedia('(max-width:960px)').matches
const fmt = (n) =>
  n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
const titleOf = (el, i) =>
  (
    el.getAttribute('data-title') ||
    el.querySelector('h1,h2,h3')?.textContent ||
    el.getAttribute('aria-label') ||
    'Slide ' + (i + 1)
  )
    .trim()
    .slice(0, 80)
const filename = (n) =>
  ((n || '')
    .trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-')
    .replace(/\.html?$/i, '')
    .slice(0, 100) || 'Untitled') + '.html'
const compact = (s) => s.replace(/\s+/g, ' ').trim().slice(0, 54)
const getStyle = (el) => doc.defaultView.getComputedStyle(el)
const setClick = (id, fn) => {
  $(id).onclick = fn
}
const toast = (s) => {
  clearTimeout(tid)
  $('toast').textContent = s
  $('toast').hidden = false
  tid = setTimeout(() => ($('toast').hidden = true), 3200)
}
function message(s) {
  if (modal.open && $('msg')) $('msg').textContent = s
  else toast(s)
}
function popup(title, content, closeLabel = 'Close dialog') {
  modal.innerHTML = `<div class="dialoghead"><h2 id="heading">${esc(title)}</h2><div class="spacer"></div><button id="close" autofocus aria-label="${closeLabel}" class="icon">${icon('X')}</button></div><div class="body">${content}<div id="msg" role="alert"></div></div>`
  setClick('close', () => modal.close())
  if (!modal.open) modal.showModal()
  $('close').focus()
}
function ask(title, text, label, fn, destructive = false) {
  popup(
    title,
    `<p>${esc(text)}</p><div class="footrow"><button id="cancel">Cancel</button><button id="ok" class="${destructive ? 'danger outlined' : 'primary'}">${esc(label)}</button></div>`,
  )
  setClick('cancel', () => modal.close())
  setClick('ok', () => {
    modal.close()
    fn()
  })
}
function choose(anchor, items) {
  menu.innerHTML = items
    .map((a, i) =>
      a
        ? `<button aria-label="${esc(a[1])}" data-n="${i}" class="${a[4] || ''}" ${a[5] ? 'disabled' : ''}>${icon(a[0])}${esc(a[1])}<kbd>${esc(a[3])}</kbd></button>`
        : '<hr>',
    )
    .join('')
  menu.showModal()
  const r = anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : anchor
  menu.style.left = Math.max(6, Math.min(innerWidth - menu.offsetWidth - 7, r.left)) + 'px'
  menu.style.top = Math.max(6, Math.min(innerHeight - menu.offsetHeight - 7, r.bottom + 5)) + 'px'
  menu.onclick = (e) => {
    const b = e.target.closest('button')
    if (b) {
      menu.close()
      items[+b.dataset.n][2]()
    } else if (e.target === menu) menu.close()
  }
}
modal.onclick = (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close()
  }
}
const toggle = (sel, key, val) =>
  all(sel).forEach((b) => {
    const on = b.dataset[key] === val
    b.classList.toggle('active', on)
    b.setAttribute('aria-pressed', on)
  })
const closePanels = () => body.classList.remove('left', 'right')
function panel(left) {
  if (mobile()) {
    const k = left ? 'left' : 'right',
      open = body.classList.contains(k)
    closePanels()
    if (!open) body.classList.add(k)
  } else {
    body.classList.remove('focus')
    body.classList.toggle(left ? 'hideRail' : 'hideInsp')
  }
}
function status() {
  for (const id of ['visual', 'inspector', 'rail', 'insert']) $(id).inert = changedCode
  $('visual').classList.toggle('pending', changedCode)
  $('insert').disabled = changedCode

  $('file-name').textContent = name
  $('rename').title = 'Rename ' + name
  document.title = (dirty ? '• ' : '') + name + ' | HTML Forge'
  const label = slides.length + ' slide' + (slides.length > 1 ? 's' : '')
  $('save-state').textContent = changedCode
    ? 'Source changes pending'
    : dirty
      ? 'Unsaved changes'
      : cloud
        ? 'Cloud revision ' + cloud.rev
        : label + ' ready'
  $('stats').textContent =
    fmt(new Blob([source]).size) +
    '   ·   ' +
    (cloud ? (cloud.edit ? 'Cloud linked' : 'Shared copy') : 'Local only')
  $('cloud').classList.toggle('connected', !!cloud)
  $('undo').disabled = cursor === 0 && !changedCode
  $('redo').disabled = cursor >= history.length - 1 && !changedCode
  $('pageNo').textContent = `${index + 1} / ${slides.length}`
  $('previous').disabled = index === 0
  $('next').disabled = index === slides.length - 1
}
function syncVisual() {
  toggle('[data-view]', 'view', view)
  toggle('[data-mode]', 'mode', mode)
  toggle('[data-left]', 'left', side)
  toggle('[data-tab]', 'tab', tab)
  $('visual').hidden = view === 'code'
  $('code').hidden = view === 'visual'
  body.classList.toggle('codeOnly', view === 'code')
  $('slides').hidden = side !== 'slides'
  $('layers').hidden = side !== 'layers'
  $('add').title = side === 'slides' ? 'Add slide' : 'Insert element'
  $('focus').classList.toggle('active', body.classList.contains('focus'))
}
function stash() {
  if (!dirty || stagedDraft) return
  const html = raw()
  try {
    sessionStorage.setItem(
      DRAFT,
      JSON.stringify({ html, name, id: localId, index, preset, pageMode, savedAt: new Date().toISOString() }),
    )
  } catch {
    try {
      sessionStorage.removeItem(DRAFT)
    } catch {}
    $('save-state').textContent = 'Unsaved · recovery unavailable'
  }
}
function mark() {
  dirty = true
  version++
  status()
  clearTimeout(saveTimer)
  saveTimer = setTimeout(stash, 220)
}
function clearDraft() {
  clearTimeout(saveTimer)
  if (!stagedDraft)
    try {
      sessionStorage.removeItem(DRAFT)
    } catch {}
}
function clean() {
  return [...doc.childNodes]
    .map((n) =>
      n.nodeType === 10
        ? new XMLSerializer().serializeToString(n) + '\n'
        : n.nodeType === 8
          ? '<!--' + n.data + '-->'
          : n.outerHTML || '',
    )
    .join('')
}
const shape = () =>
  ({ '16:9': [1280, 720], '4:3': [960, 720], Phone: [390, 844], Tablet: [768, 1024], Page: [1200, 1040] })[
    preset
  ] || [1280, 720]
function fit() {
  if (view === 'code') return
  const vp = $('viewport'),
    pad = innerWidth <= 760 ? 28 : 72
  ;[winW, winH] = shape()
  const available = Math.min((vp.clientWidth - pad) / winW, (vp.clientHeight - pad) / winH)
  scale = zoom === 'fit' ? Math.max(0.05, available) : Number(zoom)
  wrap.style.aspectRatio = preset === '4:3' ? '4 / 3' : preset === '16:9' ? '16 / 9' : winW + ' / ' + winH
  wrap.dataset.zoom = zoom
  wrap.style.width = winW * scale + 'px'
  wrap.style.height = winH * scale + 'px'
  frame.style.width = winW + 'px'
  frame.style.height = winH + 'px'
  frame.style.transform = `scale(${scale})`
  $('shape').textContent = preset
  $('scale').textContent = zoom === 'fit' ? 'Fit' : Math.round(scale * 100) + '%'
  $('ztext').title = 'Actual zoom ' + Math.round(scale * 100) + '%'
  $('preset').value = preset
  $('zoom').value = zoom
  updateBox()
}
new ResizeObserver(fit).observe($('viewport'))
function paths(e) {
  const path = []
  while (e && e !== doc.body && e.parentElement) {
    path.unshift([...e.parentElement.children].indexOf(e))
    e = e.parentElement
  }
  return path
}
function findPath(p) {
  return p?.reduce((e, i) => e?.children[i], doc.body)
}
function cssPath(p) {
  return 'html>body' + p.map((i) => '>:nth-child(' + (i + 1) + ')').join('')
}
function detect() {
  const explicit = all('[data-slide],.slide', doc).filter((e) => doc.body.contains(e) && e !== doc.body)
  let list = explicit.length ? explicit : all('section', doc)
  list = list.filter((e) => !list.some((x) => x !== e && x.contains(e)))
  return list.length ? list : [doc.body]
}
let hiddenInitially = new WeakSet()
function locate() {
  sheet.replaceSync('')
  slides = pageMode ? [doc.body] : detect()
  hiddenInitially = new WeakSet(slides.filter((el) => getStyle(el).display === 'none'))
  index = Math.max(0, Math.min(index, slides.length - 1))
}
function cssFor(i) {
  if (slides[0] === doc.body) return ''
  return slides
    .map(
      (s, j) =>
        cssPath(paths(s)) +
        (i === j
          ? '{visibility:visible!important;opacity:1!important;content-visibility:visible!important;' +
            (hiddenInitially.has(s) ? 'display:block!important;' : '') +
            '}'
          : '{display:none!important}'),
    )
    .join('\n')
}
function paint() {
  if (!sheet) return
  const css = cssFor(index)
  sheet.replaceSync(
    css +
      '\nhtml{scroll-behavior:auto!important} *{animation-play-state:paused!important;transition:none!important;cursor:' +
      (mode === 'move' ? 'move' : mode === 'text' ? 'text' : 'default') +
      '!important}' +
      (mode === 'move' ? '*{touch-action:none!important;user-select:none!important}' : '') +
      (hover && hover.isConnected && hover !== selected
        ? cssPath(paths(hover)) + '{outline:1px dashed #66b2ff!important;outline-offset:2px}'
        : ''),
  )
}
function updateBox() {
  const b = $('box')
  if (!ready || !selected?.isConnected || editing || view === 'code' || !selected.getClientRects().length) {
    b.hidden = true
    return
  }
  const r = selected.getBoundingClientRect()
  const x = Math.max(0, r.left * scale),
    y = Math.max(0, r.top * scale),
    w = Math.min(r.right, winW) * scale - x,
    h = Math.min(r.bottom, winH) * scale - y
  if (w <= 0 || h <= 0) {
    b.hidden = true
    return
  }
  b.hidden = false
  Object.assign(b.style, { left: x - 3 + 'px', top: y - 2 + 'px', width: w + 6 + 'px', height: h + 4 + 'px' })
}
const policy = (network) =>
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob: ${network ? 'https:' : ''}; font-src data: ${network ? 'https:' : ''}; style-src 'unsafe-inline' ${network ? 'https:' : ''}; media-src data: blob: ${network ? 'https:' : ''}; form-action 'none'; base-uri 'none'">`
function protectedSource(html, network = false) {
  // Parse in an inert template document. Omit refresh directives in the rendered copy.
  const guarded = html.replace(/<meta\b[^>]*http-equiv\s*=\s*["']?\s*refresh\b[^>]*>/gi, '')
  return guarded.replace(
    /^(\s*(?:<!doctype[^>]*>)?\s*(?:<html(?:\s[^>]*)?>)?\s*(?:<head(?:\s[^>]*)?>)?)/i,
    (_, start) => start + policy(network),
  )
}
function render(p = null) {
  ready = false
  editing = drag = selected = hover = sheet = null
  $('box').hidden = true
  const n = ++loadId
  frame.onload = () => {
    if (n !== loadId || !frame.contentDocument?.body) return
    doc = frame.contentDocument
    const guard = doc.querySelector('meta[http-equiv="Content-Security-Policy" i]')
    if (guard?.content.includes("default-src 'none'; img-src data: blob:")) guard.remove()
    sheet = new doc.defaultView.CSSStyleSheet()
    doc.adoptedStyleSheets = [sheet]
    locate()
    ready = true
    wireFrame()
    paint()
    syncVisual()
    fit()
    select(p === 'first' ? active().querySelector('h1,h2,p') : findPath(p))
    drawRail()
    status()
    if (focusAfterLoad) {
      const fn = focusAfterLoad
      focusAfterLoad = null
      fn()
    }
  }
  frame.srcdoc = protectedSource(source, !offline)
}
function setDocument(html, n, options = {}) {
  if (ready) finishText()
  if (currentProject && !options.cloud) stripLink()
  currentProject++
  clearTimeout(saveTimer)
  clearTimeout(thumbTimer)
  name = n
  fileHandle = options.handle || null
  localId = options.id || crypto.randomUUID()
  source = html
  cloud = options.cloud || null
  dirty = !!options.dirty
  changedCode = false
  offline = true
  pageMode = !!options.pageMode
  index = options.index || 0
  preset = ['16:9', '4:3', 'Page', 'Tablet', 'Phone'].includes(options.preset) ? options.preset : '16:9'
  zoom = 'fit'
  view = 'visual'
  mode = 'select'
  side = 'slides'
  tab = 'design'
  history = [{ html, index }]
  cursor = 0
  closePanels()
  body.classList.remove('focus')
  clearDraft()
  render(options.example ? 'first' : null)
  if (dirty) mark()
}
function commit(next = clean(), group = '', redraw = false) {
  if (next === source) return
  const prev = history[cursor]
  history.splice(cursor + 1)
  const merge = group && prev.group === group && Date.now() - prev.at < 750
  if (!merge) {
    cursor++
  } else history.pop()
  source = next
  history.push({ html: source, index, group, at: Date.now(), path: selected ? paths(selected) : null })
  while (history.length > 2 && (history.length > 70 || history.length * source.length > 45000000)) {
    history.shift()
    cursor--
  }
  if (view !== 'visual' && !changedCode) syncCode()
  mark()
  clearTimeout(thumbTimer)
  thumbTimer = setTimeout(() => {
    if (ready) drawRail(!redraw)
  }, 210)
}
function undoBy(delta) {
  if (changedCode) {
    ;(delta < 0 ? undo : redo)(cm)
    return
  }
  finishText()
  const snap = history[cursor + delta]
  if (!snap) return
  cursor += delta
  index = snap.index
  source = snap.html
  mark()
  render(snap.path)
  if (view !== 'visual') syncCode()
}
function go(i) {
  if (!ready || changedCode || i < 0 || i >= slides.length) return
  finishText()
  index = i
  hover = null
  history[cursor].index = index
  paint()
  doc.defaultView.scrollTo(0, 0)
  select(null)
  status()
  closePanels()
  all('.thumb').forEach((t, j) => {
    t.classList.toggle('active', i === j)
    t.querySelector('.tile').setAttribute('aria-current', String(i === j))
  })
  $('slides').children[i]?.scrollIntoView({ block: 'nearest' })
}
function smallSource(i) {
  // One stylesheet and only the active section's assets per thumbnail.
  const copy = doc.documentElement.cloneNode(true)
  const others = slides.map((el) => paths(el).reduce((e, j) => e?.children[j], copy.querySelector('body')))
  others.forEach((el, j) => {
    if (i !== j && el) {
      el.replaceChildren()
      el.style.setProperty('display', 'none', 'important')
    }
  })
  all('script,iframe,embed,object,link:not([rel="stylesheet"]),video,audio,meta[http-equiv]', copy).forEach(
    (el) => el.remove(),
  )
  if (others[i] && slides[i] !== doc.body) {
    if (hiddenInitially.has(slides[i])) others[i].style.setProperty('display', 'block', 'important')
    if (slides[i].hidden) others[i].hidden = false
  }
  return (
    '<!doctype html>' +
    copy.outerHTML.replace(
      /<head\b[^>]*>/i,
      (m) =>
        m +
        policy(!offline) +
        '<style>*{animation:none!important;transition:none!important;scrollbar-width:none!important}</style>',
    )
  )
}
const tileObserver = new ResizeObserver((entries) =>
  entries.forEach(({ target }) => {
    const f = target.firstChild
    if (f) f.style.transform = 'scale(' + target.clientWidth / 1280 + ')'
  }),
)
const lazy = new IntersectionObserver(
  (entries) =>
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting && ready && target.isConnected) {
        const i = +target.dataset.i
        if (slides[i]) {
          target.srcdoc = smallSource(i)
          lazy.unobserve(target)
        }
      }
    }),
  { rootMargin: '200px' },
)
function drawRail(one = false) {
  if (!ready) return
  const root = $('slides')
  if (!one || root.children.length !== slides.length) {
    const scroll = root.scrollTop
    tileObserver.disconnect()
    lazy.disconnect()
    root.innerHTML = slides
      .map(
        (s, i) =>
          `<div class="thumb ${i === index ? 'active' : ''}" draggable="true"><div class="no">${i + 1}</div><button class="tile" aria-current="${i === index}"><iframe loading="lazy" title="Slide thumbnail ${i + 1}" aria-hidden="true" data-i="${i}" tabindex="-1" width="1280" height="720" sandbox=""></iframe></button><button class="more" title="Slide actions" aria-label="Slide ${i + 1} actions">${icon('Ellipsis')}</button></div>`,
      )
      .join('')
    root.scrollTop = scroll
    ;[...root.children].forEach((el, i) => {
      const b = el.querySelector('.tile')
      tileObserver.observe(b)
      lazy.observe(b.firstChild)
      b.onclick = () => go(i)
      el.querySelector('.more').onclick = (e) => slideMenu(e.currentTarget, i)
      el.oncontextmenu = (e) => {
        e.preventDefault()
        slideMenu({ left: e.clientX, bottom: e.clientY }, i)
      }
      el.ondragstart = (e) => {
        slideDrag = i
        e.dataTransfer.setData('text/plain', String(i))
      }
      el.ondragover = (e) => {
        if (slideDrag >= 0) {
          e.preventDefault()
          el.classList.add('over')
        }
      }
      el.ondragleave = () => el.classList.remove('over')
      el.ondragend = () => {
        slideDrag = -1
        all('.over').forEach((x) => x.classList.remove('over'))
      }
      el.ondrop = (e) => {
        if (slideDrag >= 0) {
          e.preventDefault()
          el.classList.remove('over')
          reorder(slideDrag, i)
          slideDrag = -1
        }
      }
    })
  } else root.children[index].querySelector('iframe').srcdoc = smallSource(index)
  slides.forEach((s, i) => {
    const b = root.children[i].querySelector('.tile')
    b.title = titleOf(s, i)
    b.setAttribute('aria-label', `Slide ${i + 1}: ${b.title}`)
  })
  if (side === 'layers') layers()
}
function layers() {
  const root = $('layers'),
    nodes = [
      active(),
      ...all('*', active()).filter((e) => !e.closest('script,style,template,svg *') && e.tagName !== 'BR'),
    ].slice(0, 500)
  root.innerHTML = nodes
    .map(
      (el, i) =>
        `<button class="${el === selected ? 'active' : ''}" style="padding-left:${7 + Math.min(5, paths(el).length - paths(active()).length) * 11}px">${icon(el.matches('img,svg') ? 'Image' : el.children.length ? 'Box' : 'Type')}<span class="ellipsis">${esc(el.id ? '#' + el.id : el.children.length ? el.localName : compact(el.textContent) || el.localName)}</span></button>`,
    )
    .join('')
  ;[...root.children].forEach(
    (b, j) =>
      (b.onclick = () => {
        nodes[j].scrollIntoView({ block: 'nearest' })
        select(nodes[j])
        closePanels()
      }),
  )
}

// Reversible visual editing
function select(el, keep = false) {
  if (!ready) return
  if (selected !== el) $('fields').scrollTop = 0
  selected = el || null
  hover = null
  paint()
  updateBox()
  if (!keep) tab = selected ? 'design' : 'page'
  syncVisual()
  inspect()
  if (side === 'layers') layers()
}
function translate(el) {
  const m = el.style.transform.match(/^translate\(([-.\d]+)px,\s*([-.\d]+)px\)/)
  return m ? [+m[1], +m[2]] : [0, 0]
}
function move(el, x, y) {
  const old = el.style.transform.replace(/^translate\(([-.\d]+)px,\s*([-.\d]+)px\)\s*/, '')
  let rest = old === 'none' ? '' : old
  if (!el.style.transform && getStyle(el).transform !== 'none') rest = getStyle(el).transform
  el.style.transform = ((x || y ? `translate(${Math.round(x)}px, ${Math.round(y)}px) ` : '') + rest).trim()
  updateBox()
}
function finishText() {
  if (!editing) return
  const { el, attr, before } = editing
  editing = null
  if (attr === null) el.removeAttribute('contenteditable')
  else el.setAttribute('contenteditable', attr)
  if (el.innerHTML !== before) commit()
  if (selected === el) {
    inspect()
    updateBox()
  }
}
function textEdit(el) {
  if (el && el.children.length && el.querySelector('img,div,h1,h2,h3,section,footer,table,ul,ol,video,svg')) {
    select(el)
    toast('Choose a text element inside this group.')
    return
  }
  if (
    !el ||
    el.closest('svg') ||
    el.matches('img,input,textarea,video,audio,canvas,iframe,select,script,style,br,hr') ||
    el === doc.body
  )
    return
  finishText()
  select(el)
  editing = { el, attr: el.getAttribute('contenteditable'), before: el.innerHTML }
  el.contentEditable = 'true'
  el.focus()
  updateBox()
  const r = doc.createRange()
  r.selectNodeContents(el)
  const s = doc.getSelection()
  s.removeAllRanges()
  s.addRange(r)
  el.addEventListener('blur', finishText, { once: true })
}
function wireFrame() {
  const d = doc
  const target = (e) => {
    const t = e.target.closest?.('svg') || e.target
    return !t || t === d.body || t === d.documentElement ? null : t
  }
  d.addEventListener(
    'pointerover',
    (e) => {
      if (!editing && !drag && d === doc) {
        hover = target(e)
        paint()
      }
    },
    true,
  )
  d.addEventListener(
    'pointerout',
    (e) => {
      if (!e.relatedTarget && d === doc) {
        hover = null
        paint()
      }
    },
    true,
  )
  d.addEventListener(
    'click',
    (e) => {
      if (editing?.el.contains(e.target)) return
      e.preventDefault()
      e.stopPropagation()
      const el = target(e)
      finishText()
      if (mode === 'text' && el) textEdit(el)
      else select(el)
    },
    true,
  )
  d.addEventListener(
    'dblclick',
    (e) => {
      const el = target(e)
      if (!editing && el && mode === 'select') {
        if (el.matches('img')) {
          select(el)
          imagePicker(true)
        } else textEdit(el)
      }
    },
    true,
  )
  d.addEventListener(
    'paste',
    (e) => {
      if (editing) {
        e.preventDefault()
        d.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
      }
    },
    true,
  )
  d.addEventListener('keydown', onKey, true)
  d.addEventListener(
    'pointerdown',
    (e) => {
      if (mode !== 'move' || e.button !== 0) return
      const el = target(e)
      if (!el || el === active()) return
      e.preventDefault()
      select(el)
      const [x, y] = translate(el)
      drag = { el, startX: e.clientX, startY: e.clientY, x, y }
      try {
        el.setPointerCapture(e.pointerId)
      } catch {}
    },
    true,
  )
  d.addEventListener(
    'pointermove',
    (e) => {
      if (drag) {
        const { el, startX, startY, x, y } = drag
        move(el, x + e.clientX - startX, y + e.clientY - startY)
      }
    },
    true,
  )
  for (const ev of ['pointerup', 'pointercancel'])
    d.addEventListener(
      ev,
      () => {
        if (drag) {
          drag = null
          commit()
          inspect()
        }
      },
      true,
    )
  d.addEventListener('scroll', updateBox, true)
  d.addEventListener('load', updateBox, true)
  d.addEventListener('contextmenu', (e) => {
    if (editing) return
    e.preventDefault()
    select(target(e))
    const r = frame.getBoundingClientRect()
    actions({ left: r.x + e.clientX * scale, bottom: r.y + e.clientY * scale })
  })
  d.defaultView.addEventListener('resize', updateBox)
}
function structure(el, slide = index) {
  index = slide
  locate()
  select(el?.isConnected ? el : null)
  commit(clean(), '', true)
  clearTimeout(thumbTimer)
  drawRail()
  status()
  $('slides').children[index]?.scrollIntoView({ block: 'nearest' })
}
function copyNode(el) {
  const copy = el.cloneNode(true)
  for (const n of [copy, ...all('[id]', copy)])
    if (n.id) {
      let i = 2
      while (doc.getElementById(n.id + '-' + i)) i++
      n.id += '-' + i
    }
  return copy
}
function reorder(a, b) {
  if (a === b || b < 0 || b >= slides.length || !slides[a] || slides[b].parentNode !== slides[a].parentNode)
    return
  const node = slides[a]
  if (a < b) slides[b].after(node)
  else slides[b].before(node)
  structure(null, b)
}
function slideMenu(anchor, i) {
  const single = slides[0] === doc.body
  choose(anchor, [
    ['Pencil', 'Rename slide', () => renameSlide(i)],
    [
      'Copy',
      'Duplicate slide',
      () => {
        slides[i].after(copyNode(slides[i]))
        structure(null, i + 1)
      },
      '',
      '',
      single,
    ],
    [
      'Plus',
      'Add slide after',
      () => {
        go(i)
        addSlide()
      },
    ],
    null,
    ['ArrowUp', 'Move up', () => reorder(i, i - 1), '', '', i === 0],
    ['ArrowDown', 'Move down', () => reorder(i, i + 1), '', '', i === slides.length - 1],
    [
      'Trash2',
      'Delete slide',
      () => {
        slides[i].remove()
        structure(null, Math.min(i, slides.length - 2))
      },
      '',
      'danger',
      slides.length < 2,
    ],
  ])
}
function renameSlide(i) {
  editValue('Rename slide', titleOf(slides[i], i), (v) => {
    slides[i].setAttribute('data-title', v)
    commit(clean(), '', true)
    drawRail()
  })
}
function addSlide() {
  if (!ready) return
  choose($('add'), [
    [
      'Heading1',
      'Title and body',
      () => makeSlide('<h2>New idea</h2><p>Double-click to edit this text.</p>'),
    ],
    ['Type', 'Large quote', () => makeSlide('<h2 style="font-style:italic">A thought worth sharing.</h2>')],
    ['Square', 'Empty slide', () => makeSlide('')],
    [
      'CopyPlus',
      'Duplicate current',
      () => {
        active().after(copyNode(active()))
        structure(null, index + 1)
      },
      '',
      '',
      active() === doc.body,
    ],
  ])
}
function makeSlide(inner) {
  if (active() === doc.body) {
    pageMode = false
    if (detect()[0] === doc.body) {
      const first = doc.createElement('section')
      first.setAttribute('data-slide', '')
      first.append(...doc.body.childNodes)
      doc.body.append(first)
    }
    locate()
  }
  const s = doc.createElement('section')
  s.className = 'slide'
  if (!active().matches('[data-slide],.slide')) s.className = ''
  s.style.cssText =
    'box-sizing:border-box;min-height:100vh;background:#faf9f6;color:#171c24;padding:7vw;display:flex;flex-direction:column;justify-content:center;align-items:flex-start'
  s.innerHTML = inner
  if (s.firstChild) s.firstChild.style.fontSize = '6vw'
  if (s.querySelector('p')) s.querySelector('p').style.fontSize = '2vw'
  active().after(s)
  structure(s.firstChild, index + 1)
  closePanels()
}
function change(action) {
  const el = selected
  if (!el || el === doc.body) return
  if (el === active()) {
    if (action === 'duplicate') {
      el.after(copyNode(el))
      structure(null, index + 1)
    } else if (action === 'delete' && slides.length > 1) {
      el.remove()
      structure(null, index)
    } else if (['up', 'down'].includes(action)) reorder(index, index + (action === 'up' ? -1 : 1))
    return
  }
  if (action === 'delete') {
    el.remove()
    structure(null)
    return
  }
  if (action === 'duplicate') {
    const cp = copyNode(el)
    el.after(cp)
    structure(cp)
    return
  }
  if (action === 'up') el.previousElementSibling?.before(el)
  if (action === 'down') el.nextElementSibling?.after(el)
  structure(el)
}
function actions(anchor) {
  if (!selected) return slideMenu(anchor, index)
  choose(anchor, [
    ['Type', 'Edit text', () => textEdit(selected)],
    ['Copy', 'Duplicate', () => change('duplicate'), '⌘D'],
    ['ArrowUp', 'Move earlier', () => change('up')],
    ['ArrowDown', 'Move later', () => change('down')],
    ['Layers', 'Select parent', () => select(selected.parentElement), '', '', selected === active()],
    null,
    [
      'RotateCcw',
      'Reset offset',
      () => {
        move(selected, 0, 0)
        commit()
        inspect()
      },
    ],
    ['Trash2', 'Delete', () => change('delete'), 'Del', 'danger'],
  ])
}
function insertMenu(anchor) {
  choose(anchor, [
    ['Heading1', 'Heading', () => insert('h2', 'New heading')],
    ['Type', 'Paragraph', () => insert('p', 'Double-click to edit this text.')],
    ['Image', 'Upload image', () => imagePicker(false)],
    ['Link', 'Link button', () => insert('a', 'Read more')],
    ['Square', 'Shape', () => insert('div', '')],
    ['Minus', 'Divider', () => insert('hr', '')],
    ['List', 'List', () => insert('ul', '')],
  ])
}
function imagePicker(replace) {
  editingImage = replace
  $('photo').click()
}
$('photo').onchange = async (e) => {
  const f = e.target.files[0]
  e.target.value = ''
  if (!f) return
  if (!/^image\/(png|jpeg|gif|webp)$/.test(f.type) || f.size > 6 * 1024 * 1024)
    return toast('Choose a PNG, JPEG, GIF or WebP up to 6 MB.')
  const r = new FileReader(),
    el = selected,
    id = currentProject
  r.onload = () => {
    if (id !== currentProject) return
    if (editingImage && el?.matches('img')) {
      el.src = r.result
      el.removeAttribute('srcset')
      commit()
      inspect()
    } else insert('img', r.result)
  }
  r.readAsDataURL(f)
}
function insert(tag, text) {
  if (!ready) return
  const el = doc.createElement(tag)
  if (tag === 'img') {
    el.src = text
    el.alt = ''
    el.style.cssText = 'width:35%;height:auto;max-width:100%'
  } else if (tag === 'ul') {
    el.innerHTML = '<li>First idea</li><li>Second idea</li>'
    el.style.fontSize = '2vw'
  } else if (tag === 'hr')
    el.style.cssText = 'width:75%;border:0;border-top:2px solid currentColor;margin:2vw 0'
  else if (tag === 'div') el.style.cssText = 'width:14vw;height:10vw;background:#ff804a;border-radius:10px'
  else {
    el.textContent = text
    el.style.cssText = 'font-size:' + (tag === 'h2' ? '5' : '2') + 'vw;margin:1.4vw 0'
    if (tag === 'a') {
      el.href = '#'
      el.style.cssText +=
        ';display:inline-block;color:white;background:#24463c;padding:1vw 2vw;border-radius:6px;text-decoration:none'
    }
  }
  if (selected && selected !== active() && active().contains(selected) && !selected.closest('svg'))
    selected.after(el)
  else active().append(el)
  structure(el)
  el.scrollIntoView({ block: 'nearest' })
  closePanels()
}
function colour(s) {
  const c = s?.match(/[\d.]+/g)
  return !c || +c[3] === 0
    ? 'transparent'
    : '#' +
        c
          .slice(0, 3)
          .map((v) => Math.round(+v).toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase()
}
const group = (title, inside) =>
  `<section class="group">${title ? '<h3>' + title + '</h3>' : ''}${inside}</section>`
const pair = (a, b) => `<div class="row">${a}${b}</div>`
const field = (title, id, value, unit = '', min = '') =>
  `<label class="field">${title}<input id="${id}" type="number" step="any" value="${Math.round(parseFloat(value) * 100) / 100 || 0}" ${min !== '' ? 'min="' + min + '"' : ''}>${unit ? '<span>' + unit + '</span>' : ''}</label>`
const input = (title, id, value) =>
  `<label>${title}<input type="text" id="${id}" value="${esc(value)}"></label>`
const options = (id, arr, val, label) =>
  `<select id="${id}" aria-label="${label}">${arr
    .map((a) => {
      const [v, t] = Array.isArray(a) ? a : [a, a]
      return `<option value="${esc(v)}" ${String(v) === String(val) ? 'selected' : ''}>${esc(t)}</option>`
    })
    .join('')}</select>`
const act = (id, ico, title, text = '', cls = 'icon') =>
  `<button id="${id}" title="${title}" aria-label="${title}" class="${cls}">${icon(ico)}${text}</button>`
function colourRow(title, id, value) {
  return pair(
    `<span class="meta" style="margin:0;flex:0 0 55px">${title}</span>`,
    `<div class="colour"><input type="color" id="${id}" aria-label="${title} colour" value="${value === 'transparent' ? '#ffffff' : value}"><input id="${id}Hex" aria-label="${title} value" value="${esc(value)}"></div>`,
  )
}
function inspect() {
  const container = $('fields'),
    el = tab === 'page' || !selected ? active() : selected
  if (!el) return
  const previousScroll = container.scrollTop,
    cs = getStyle(el),
    screenMode = tab === 'page' || !selected
  const [x, y] = translate(el),
    s = el.style,
    leaf =
      !el.children.length &&
      !el.matches('img,svg,br,hr,input,video,canvas,iframe,script,style,object,embed,textarea')
  const id = el.localName
  let out = ''
  if (screenMode) {
    out = group(
      '',
      `<div class="line">${icon('Presentation')}<span class="ellipsis">${esc(titleOf(el, index))}</span></div><div class="meta">${active() === doc.body ? 'Full document' : 'Slide ' + (index + 1) + ' of ' + slides.length}</div>`,
    )
    out += group(
      'Document',
      input('Page title', 'pageTitle', doc.title) +
        input('Slide name', 'slideName', el.getAttribute('data-title') || '') +
        `<label>Editing mode${options(
          'pageMode',
          [
            ['slides', 'Detect slides'],
            ['page', 'Full page'],
          ],
          pageMode ? 'page' : 'slides',
          'Editing mode',
        )}</label>`,
    )
    out += group(
      'Canvas',
      colourRow('Fill', 'fill', colour(cs.backgroundColor)) +
        `<div class="meta">Select an element on the canvas or in Layers to edit its design.</div>`,
    )
    out += group(
      'Preview',
      `<button class="wide outlined" id="network">${icon(offline ? 'LockKeyhole' : 'ExternalLink')}${offline ? 'Load external assets' : 'Block external assets'}</button><div class="meta">${offline ? 'Remote images, fonts and styles are blocked.' : 'HTTPS styles, fonts and images can contact their original hosts.'}</div>`,
    )
  } else {
    const label = el.matches('h1,h2,h3,h4,h5,h6')
      ? 'Heading ' + id[1]
      : {
          p: 'Paragraph',
          img: 'Image',
          a: 'Link',
          div: 'Container',
          section: 'Section',
          span: 'Text',
          svg: 'Vector',
          button: 'Button',
        }[id] || id
    out = group(
      '',
      `<div class="line">${icon(id === 'img' ? 'Image' : leaf ? 'Type' : 'Box')}${esc(label)} <span class="spacer"></span><span class="chip">&lt;${esc(id)}&gt;</span></div>`,
    )
    if (leaf)
      out += group(
        'Content',
        `<textarea id="content" aria-label="Text content" rows="2">${esc(el.textContent)}</textarea>`,
      )
    if (id === 'a') out += group('Link', input('Destination', 'href', el.getAttribute('href')))
    if (id === 'img')
      out += group(
        'Image',
        `<button id="replace" class="wide outlined">${icon('ImagePlus')}Replace image</button>` +
          input('Alternative text', 'alt', el.alt) +
          (el.getAttribute('src')?.startsWith('data:')
            ? ''
            : input('Image URL', 'url', el.getAttribute('src'))),
      )
    if (!el.matches('img,svg,hr,video,canvas,iframe')) {
      const font = cs.fontFamily.split(',')[0].replace(/["']/g, ''),
        weight = cs.fontWeight
      out += group(
        'Typography',
        options(
          'font',
          [
            ...new Set([
              font,
              'Inter',
              'Arial',
              'Georgia',
              'Times New Roman',
              'Helvetica',
              'Verdana',
              'Trebuchet MS',
              'Courier New',
              'system-ui',
              'monospace',
            ]),
          ],
          font,
          'Font family',
        ) +
          pair(
            `<label>Weight${options(
              'weight',
              [
                ['100', 'Thin'],
                ['200', 'Extra light'],
                ['300', 'Light'],
                ['400', 'Regular'],
                ['500', 'Medium'],
                ['600', 'Semibold'],
                ['700', 'Bold'],
                ['800', 'Extra bold'],
                ['900', 'Black'],
              ],
              weight,
              'Font weight',
            )}</label>`,
            field('Font size', 'size', cs.fontSize, 'px', 1),
          ) +
          pair(
            field(
              'Line height',
              'lineHeight',
              cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.2 : cs.lineHeight,
              'px',
              0,
            ),
            field('Spacing', 'tracking', cs.letterSpacing, 'px'),
          ) +
          `<div class="row"><div class="tabset">${['left', 'center', 'right', 'justify'].map((v, i) => act('align' + i, ['AlignLeft', 'AlignCenter', 'AlignRight', 'AlignJustify'][i], 'Align ' + v, '', (cs.textAlign === 'start' ? 'left' : cs.textAlign) === v ? 'active' : '')).join('')}</div></div><div class="row"><div class="tabset">${act('bold', 'Bold', 'Bold', '', +weight >= 600 ? 'active' : '')}${act('italic', 'Italic', 'Italic', '', cs.fontStyle === 'italic' ? 'active' : '')}${act('underline', 'Underline', 'Underline', '', cs.textDecorationLine.includes('underline') ? 'active' : '')}${act('strike', 'Strikethrough', 'Strike through', '', cs.textDecorationLine.includes('line-through') ? 'active' : '')}</div></div>`,
      )
    }
    out += group(
      'Appearance',
      colourRow('Text', 'textColour', colour(cs.color)) +
        colourRow('Fill', 'fill', colour(cs.backgroundColor)) +
        pair(
          '<span class="meta" style="margin:0;flex:0 0 55px">Opacity</span>',
          `<input aria-label="Opacity" type="range" min="0" max="100" id="opacity" value="${+cs.opacity * 100}"><span id="opacityLabel" style="font-size:11px;flex:none">${Math.round(cs.opacity * 100)}%</span>`,
        ),
    )
    out += group(
      'Position & size',
      pair(field('X offset', 'x', x, 'px'), field('Y offset', 'y', y, 'px')) +
        pair(field('Width', 'width', cs.width, 'px', 0), field('Height', 'height', cs.height, 'px', 0)) +
        pair(
          field('Padding', 'padding', cs.paddingTop, 'px', 0),
          field('Radius', 'radius', cs.borderTopLeftRadius, 'px', 0),
        ) +
        pair(
          options('position', ['static', 'relative', 'absolute', 'fixed', 'sticky'], cs.position, 'Position'),
          act('reset', 'RotateCcw', 'Reset offset', 'Reset', 'outlined'),
        ),
    )
  }
  out += group(
    '',
    `<details><summary>HTML attributes</summary>${input('Element ID', 'elementId', el.id)}${input('CSS classes', 'classes', el.getAttribute('class'))}${input('Accessible name', 'a11y', el.getAttribute('aria-label'))}</details>`,
  )
  if (!screenMode)
    out += group(
      'Actions',
      pair(
        act('duplicate', 'Copy', 'Duplicate element', 'Copy', 'outlined'),
        act('delete', 'Trash2', 'Delete element', 'Delete', 'outlined danger'),
      ) +
        pair(
          act('up', 'ArrowUp', 'Move earlier', 'Earlier', 'outlined'),
          act('down', 'ArrowDown', 'Move later', 'Later', 'outlined'),
        ),
    )
  container.innerHTML = out
  container.scrollTop = previousScroll
  const bind = (id, fn, event = 'input') => {
    const ctrl = $(id)
    if (!ctrl) return
    ctrl.addEventListener(event, () => {
      fn(ctrl.value, ctrl)
      updateBox()
      commit(clean(), id + ':' + paths(el).join('.'))
    })
  }
  const click = (id, fn) => {
    if ($(id))
      setClick(id, () => {
        fn()
        commit()
        inspect()
        updateBox()
      })
  }
  bind('content', (v) => (el.textContent = v))
  bind('pageTitle', (v) => (doc.title = v))
  for (const [ctrl, attr] of Object.entries({
    slideName: 'data-title',
    href: 'href',
    alt: 'alt',
    url: 'src',
    elementId: 'id',
    classes: 'class',
    a11y: 'aria-label',
  }))
    bind(ctrl, (v) => (v || attr === 'alt' ? el.setAttribute(attr, v) : el.removeAttribute(attr)))
  if ($('pageMode'))
    $('pageMode').onchange = (e) => {
      pageMode = e.target.value === 'page'
      index = 0
      locate()
      select(null)
      drawRail()
      status()
    }
  if ($('network'))
    setClick('network', () => {
      offline = !offline
      render()
    })
  if ($('replace')) setClick('replace', () => imagePicker(true))
  bind('font', (v) => (s.fontFamily = v.includes(' ') ? '"' + v + '"' : v))
  bind('weight', (v) => (s.fontWeight = v))
  ;['left', 'center', 'right', 'justify'].forEach((v, i) => click('align' + i, () => (s.textAlign = v)))
  click('bold', () => (s.fontWeight = +cs.fontWeight >= 600 ? '400' : '700'))
  click('italic', () => (s.fontStyle = cs.fontStyle === 'italic' ? 'normal' : 'italic'))
  for (const [k, v] of [
    ['underline', 'underline'],
    ['strike', 'line-through'],
  ])
    click(k, () => (s.textDecorationLine = cs.textDecorationLine.includes(v) ? 'none' : v))
  for (const [k, v] of Object.entries({
    size: 'fontSize',
    lineHeight: 'lineHeight',
    tracking: 'letterSpacing',
    width: 'width',
    height: 'height',
    padding: 'padding',
    radius: 'borderRadius',
  }))
    bind(k, (val, c) => {
      if (val && c.validity.valid) s[v] = val + 'px'
    })
  for (const [k, v] of [
    ['textColour', 'color'],
    ['fill', 'backgroundColor'],
  ]) {
    bind(k, (val) => {
      s[v] = val
      $(k + 'Hex').value = val.toUpperCase()
    })
    bind(k + 'Hex', (val) => {
      if (CSS.supports('color', val)) {
        s[v] = val
        $(k).value = colour(cs[v]) === 'transparent' ? '#ffffff' : colour(cs[v])
      }
    })
  }
  bind('opacity', (v) => {
    s.opacity = +v / 100
    $('opacityLabel').textContent = v + '%'
  })
  bind('position', (v) => (s.position = v))
  for (const k of ['x', 'y']) bind(k, () => move(el, +$('x').value, +$('y').value))
  click('reset', () => move(el, 0, 0))
  for (const k of ['duplicate', 'delete', 'up', 'down']) if ($(k)) setClick(k, () => change(k))
}

// Source editing keeps binary assets folded so even large files remain navigable.
function raw() {
  if (!changedCode) return source
  return cm.state.doc
    .toString()
    .replace(/forge-asset:\/\/([a-f0-9-]+)\/(\d+)/g, (s, p, n) =>
      p === localId && assets[n] ? assets[n] : s,
    )
}
function syncCode() {
  assets = []
  const text = source.replace(
    /data:[\w.+/-]+;base64,[a-zA-Z0-9+/=]{180,}/g,
    (s) => 'forge-asset://' + localId + '/' + (assets.push(s) - 1),
  )
  $('assetInfo').textContent = assets.length
    ? assets.length + ' embedded assets folded. URLs expand on export.'
    : '⌘ / Ctrl + Enter to apply · ⌘ / Ctrl + F to find'
  const state = EditorState.create({
    doc: text,
    extensions: [
      basicSetup,
      language(),
      oneDark,
      EditorView.lineWrapping,
      keymap.of([indentWithTab]),
      EditorView.contentAttributes.of({ 'aria-label': 'HTML source', spellcheck: 'false' }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged) {
          changedCode = true
          mark()
          $('apply').disabled = false
        }
      }),
    ],
  })
  if (!cm) cm = new EditorView({ state, parent: $('editor') })
  else cm.setState(state)
  $('apply').disabled = true
}
function applyCode() {
  if (!changedCode) return
  const html = raw()
  changedCode = false
  commit(html, '', true)
  status()
  render()
  $('apply').disabled = true
}
function setView(v) {
  finishText()
  if (v === 'visual' && changedCode) applyCode()
  if (v !== 'visual' && view === 'visual') syncCode()
  view = v
  syncVisual()
  closePanels()
  requestAnimationFrame(() => {
    fit()
    cm?.requestMeasure()
  })
}
function setMode(m) {
  finishText()
  mode = m
  syncVisual()
  paint()
}
function editValue(title, value, fn, multi = false) {
  popup(
    title,
    `${multi ? '<textarea rows="7" id="editValue" aria-label="' + title + '">' + esc(value) + '</textarea>' : '<input id="editValue" aria-label="' + title + '" value="' + esc(value) + '" maxlength="110">'}<div class="footrow"><button id="ok" class="primary">Done</button></div>`,
  )
  $('editValue').select()
  setClick('ok', () => {
    const v = $('editValue').value.trim()
    modal.close()
    fn(v)
  })
  $('editValue').onkeydown = (e) => {
    if (e.key === 'Enter' && !multi) $('ok').click()
  }
}
function replaceProject(fn) {
  finishText()
  if (dirty)
    ask(
      'Leave this document?',
      'Unsaved edits will be replaced. Export your HTML or save a version first.',
      'Continue',
      fn,
      true,
    )
  else fn()
}
function newDoc() {
  popup(
    'New project',
    `<p>Start with a local, editable document.</p>${[
      ['blank', 'Square', 'Blank slide'],
      ['brief', 'PanelsTopLeft', 'Project brief · 3 slides'],
      ['alpine', 'Image', 'Alpine Journal · 5 slides'],
      ['page', 'FileCode2', 'HTML page'],
    ]
      .map(([id, i, title]) => `<button class="listbtn" id="new-${id}">${icon(i)}${title}</button>`)
      .join('')}<hr><button id="openLocal" class="listbtn">${icon('FolderOpen')}Open HTML file</button>`,
  )
  for (const [kind, n] of [
    ['blank', 'Untitled'],
    ['brief', 'Project brief'],
    ['alpine', 'Alpine Journal'],
    ['page', 'New page'],
  ])
    setClick('new-' + kind, () => {
      modal.close()
      replaceProject(() =>
        setDocument(template(kind, photos), n + '.html', {
          example: true,
          preset: kind === 'page' ? 'Page' : '16:9',
          pageMode: kind === 'page',
        }),
      )
    })
  setClick('openLocal', () => {
    modal.close()
    openFile()
  })
}
async function readFile(file, handle = null) {
  if (!file) return
  if (!/\.html?$/i.test(file.name) || !file.size || file.size > MAX)
    return toast('Choose a non-empty .html or .htm file up to 10 MB.')
  try {
    const html = await file.text()
    replaceProject(() => setDocument(html, file.name, { handle }))
  } catch {
    toast('Could not read the file.')
  }
}
async function openFile() {
  if (window.showOpenFilePicker)
    try {
      const [h] = await showOpenFilePicker({
        types: [{ description: 'HTML', accept: { 'text/html': ['.html', '.htm'] } }],
      })
      await readFile(await h.getFile(), h)
      return
    } catch (e) {
      if (e.name === 'AbortError') return
    }
  $('file-input').click()
}
function download(n, data, type = 'text/html;charset=utf-8') {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.download = n
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 20000)
}
async function save(how = 'save') {
  finishText()
  const html = raw(),
    v = version,
    p = currentProject
  let h = how === 'save' ? fileHandle : null
  try {
    if (how === 'as' && window.showSaveFilePicker)
      h = await showSaveFilePicker({
        suggestedName: name,
        types: [{ description: 'HTML', accept: { 'text/html': ['.html', '.htm'] } }],
      })
    if (h) {
      const writer = await h.createWritable()
      await writer.write(html)
      await writer.close()
      if (p === currentProject) {
        fileHandle = h
        name = h.name
      }
    } else download(name, html)
    if (p === currentProject && v === version) {
      if (changedCode) applyCode()
      dirty = false
      clearDraft()
      status()
      toast(h ? 'File saved' : 'HTML download started')
    }
  } catch (e) {
    if (e.name !== 'AbortError') toast('Save failed. Choose Export and download a copy.')
  }
}
async function copy(text, input) {
  try {
    await navigator.clipboard.writeText(text)
    if (modal.open) message('Copied to clipboard')
    else toast('Copied to clipboard')
  } catch {
    if (input) {
      input.focus()
      input.select()
      message('Press ⌘ or Ctrl + C to copy.')
    } else {
      popup('Copy HTML', '<textarea id="manual" rows="8"></textarea>')
      $('manual').value = text
      $('manual').select()
    }
  }
}
function exportsMenu() {
  choose($('export'), [
    ['Download', 'Download HTML', () => save('download')],
    ['Presentation', 'Download slideshow', slideshow],
    ['Save', 'Save', () => save(), '⌘S'],
    ['FileDown', 'Save as…', () => save('as'), '⇧⌘S'],
    ['Copy', 'Copy HTML', () => copy(raw())],
    null,
    ['CloudUpload', 'Save to cloud', share],
    ['History', 'Save a local version', snapshot],
  ])
}
function projectMenu() {
  choose($('project'), [
    ['FilePlus', 'New project', newDoc, '⌘N'],
    ['FolderOpen', 'Open HTML file', openFile, '⌘O'],
    ['Pencil', 'Rename file', rename],
    ['History', 'Local versions', versions],
    null,
    ['Cloud', 'Cloud & sharing', share],
    ['Download', 'Download HTML', () => save('download')],
    ['Keyboard', 'Help & shortcuts', help, '?'],
  ])
}
function rename() {
  editValue('Rename file', name, (n) => {
    if (!n) return
    name = filename(n)
    fileHandle = null
    mark()
  })
}
function help() {
  popup(
    'How HTML Forge works',
    `<p>Open or drop an HTML file, or start with a template. Double-click a heading to replace its text. Use Layers to reach backgrounds and overlapping elements.</p>
 <h3>Editing</h3><p>Drag slides to reorder. Switch to Move to position an element. In Split or Code, apply source with ⌘ / Ctrl + Enter. Use Page to switch between slide detection and full-page editing.</p>
 <h3>Shortcuts</h3><p>V select · T text · M move · I insert · F focus · P present<br>Arrows nudge by 1 px, Shift by 10 px. Escape clears selection.<br>⌘ / Ctrl with S save, D duplicate, Z undo, Shift + Z redo.</p>
 <h3>Saving & privacy</h3><p>HTML stays local unless you choose cloud saving. Drafts are temporary to this tab. History keeps up to 25 manual versions on this device. Local saves and cloud revisions are separate.</p>
 <p>Remote assets are blocked while editing by default. Run HTML lets scripts and external resources load in an isolated preview. Only run files you trust. Export preserves embedded scripts and references to external files.</p>`,
    'Close help',
  )
}
async function db(action, key) {
  const open = indexedDB.open('forge-local', 1)
  open.onupgradeneeded = () => open.result.createObjectStore('history', { keyPath: 'id' })
  const db = await new Promise((res, rej) => {
    open.onsuccess = () => res(open.result)
    open.onerror = () => rej(open.error)
  })
  return new Promise((res, rej) => {
    const tx = db.transaction('history', action === 'getAll' ? 'readonly' : 'readwrite')
    const s = tx.objectStore('history'),
      request = key === undefined ? s[action]() : s[action](key)
    tx.oncomplete = () => {
      db.close()
      res(request.result)
    }
    tx.onabort = () => {
      db.close()
      rej(tx.error)
    }
  })
}
async function snapshot() {
  try {
    await db('put', {
      name,
      html: raw(),
      id: crypto.randomUUID(),
      localId,
      index,
      pageMode,
      preset,
      at: Date.now(),
    })
    const rows = (await db('getAll')).sort((a, b) => b.at - a.at)
    for (const row of rows.slice(25)) await db('delete', row.id)
    if (modal.open) versions()
    else toast('Version saved on this device')
  } catch {
    message('Local history unavailable. Download an HTML copy instead.')
  }
}
async function versions() {
  try {
    const rows = (await db('getAll')).sort((a, b) => b.at - a.at)
    popup(
      'Local versions',
      `<p>Keep up to 25 snapshots across projects in this browser. Restoring opens a separate local copy.</p><button id="snap" class="primary wide">${icon('Plus')}Save current version</button>${rows.map((r, i) => `<div class="item"><div>${esc(r.name)}<div class="meta">${new Date(r.at).toLocaleString('en-AU')} · ${fmt(r.html.length)}</div></div><button id="restore${i}" class="outlined">Restore</button>${act('remove' + i, 'Trash2', 'Remove snapshot')}</div>`).join('')}`,
    )
    setClick('snap', snapshot)
    rows.forEach((r, i) => {
      setClick('restore' + i, () => {
        modal.close()
        replaceProject(() => setDocument(r.html, r.name, { ...r, id: r.localId, dirty: true }))
      })
      setClick('remove' + i, () =>
        ask(
          'Remove this version?',
          r.name,
          'Remove',
          async () => {
            await db('delete', r.id)
            versions()
          },
          true,
        ),
      )
    })
  } catch {
    message('Browser history is unavailable.')
  }
}
function share() {
  finishText()
  const canEdit = cloud?.edit
  const display = cloud
    ? `<p>Revision ${cloud.rev} · Available until ${new Date(cloud.expires).toLocaleDateString('en-AU')}.</p>`
    : ''
  const row = (title, id, edit) =>
    `<h3>${title}</h3><div class="row"><input id="${id}Link" aria-label="${title}" readonly value="${esc(link(cloud, edit))}"><button class="outlined" id="${id}Copy">${icon('Copy')}Copy</button></div>`
  popup(
    'Cloud & sharing',
    `${display}<p>${cloud ? 'Links open the last cloud save. Anyone with a view link can read and download the HTML.' : 'Save an encrypted copy to get a view link and a private edit link. Files stay local until you choose to save here.'}</p>
 ${cloud ? row('View link', 'view', false) : ''}${canEdit ? row('Private edit link', 'edit', true) + '<p class="meta">Keep this link somewhere safe. It allows changes and deletion. There is no account recovery.</p>' : ''}
 <button class="primary wide" id="cloudSave">${icon('CloudUpload')}${canEdit ? 'Update cloud copy' : cloud ? 'Save as my own copy' : 'Save to cloud'}</button>
 ${canEdit ? '<div class="row"><button id="fork" class="outlined">Save separate copy</button><button id="removeCloud" class="danger">Delete cloud copy</button></div>' : ''}
 <div class="meta">Up to 3 MB. Links expire 30 days after the last cloud save. Notes and embedded images are included. Local edits do not sync automatically.</div>`,
  )
  for (const id of ['view', 'edit'])
    if ($(id + 'Copy')) setClick(id + 'Copy', () => copy($(id + 'Link').value, $(id + 'Link')))
  setClick('cloudSave', () => cloudWrite(!canEdit))
  if (canEdit) {
    setClick('fork', () => cloudWrite(true))
    setClick('removeCloud', () =>
      ask(
        'Delete cloud copy?',
        'Both links will stop working. Your current document stays open locally.',
        'Delete',
        async () => {
          const c = cloud
          try {
            await remote(c, 'delete')
            if (c === cloud) {
              cloud = null
              mark()
              stripLink()
              toast('Cloud copy deleted')
            }
          } catch (e) {
            toast(e.message)
          }
        },
        true,
      ),
    )
  }
}
function stripLink() {
  if (location.hash.startsWith('#forge='))
    try {
      window.history.replaceState(null, '', location.pathname + location.search)
    } catch {}
}
let uploading = false
async function cloudWrite(create) {
  if (uploading) return
  const current = currentProject,
    rev = version
  uploading = true
  try {
    const c = create ? fresh() : { ...cloud }
    $('cloudSave').textContent = 'Encrypting and saving…'
    all('button', modal).forEach((b) => (b.disabled = true))
    await remote(c, create ? 'create' : 'save', { html: raw(), name, pageMode, preset })
    if (current !== currentProject) return
    cloud = c
    if (rev === version) {
      if (changedCode) applyCode()
      dirty = false
      clearDraft()
    }
    if (location.protocol === 'https:' && location.hostname === 'htmlforge.drewsdigest.com')
      window.history.replaceState(null, '', link(c, true))
    status()
    share()
    message('Cloud copy saved. Keep your edit link.')
  } catch (e) {
    share()
    message(e.message)
  } finally {
    uploading = false
  }
}
async function openLink() {
  const h = location.hash
  if (!h.startsWith('#forge=')) return
  try {
    const c = parse(h)
    popup('Opening cloud copy', '<p>Downloading and decrypting this document…</p>')
    const saved = await remote(c, 'load')
    if (!modal.open || h !== location.hash || $('heading').textContent !== 'Opening cloud copy') return
    modal.close()
    replaceProject(() => {
      setDocument(saved.html, filename(saved.name), {
        cloud: c,
        pageMode: !!saved.pageMode,
        preset: ['16:9', '4:3', 'Phone', 'Tablet', 'Page'].includes(saved.preset) ? saved.preset : '16:9',
      })
      if (!c.edit) toast('View link · Edits stay local unless you save a new copy')
    })
  } catch {
    popup(
      'Could not open this link',
      '<p>Check the full link and your connection. It may have expired or been deleted.</p>',
    )
  }
}

// Presentation mode never executes project code. Interactive preview uses a new opaque origin.
let showing = -1,
  showRatio = 16 / 9
function sizeScreen() {
  if (!show.open) return
  const s = $('screen'),
    f = s.firstChild
  if (!f) return
  const w = showing < 0 ? s.clientWidth : Math.min(s.clientWidth, s.clientHeight * showRatio)
  f.style.width = w + 'px'
  f.style.height = (showing < 0 ? s.clientHeight : w / showRatio) + 'px'
}
new ResizeObserver(sizeScreen).observe($('screen'))
function preview(i, run = false) {
  if (!ready) return
  finishText()
  showing = i
  const f = document.createElement('iframe')
  f.setAttribute('sandbox', run ? 'allow-scripts' : '')
  f.setAttribute('referrerpolicy', 'no-referrer')
  f.title = i < 0 ? 'Interactive preview' : 'Presented slide'
  f.tabIndex = -1
  if (i >= 0) {
    const [w, h] = shape()
    showRatio = w / h
    f.style.pointerEvents = 'none'
    f.srcdoc = smallSource(i)
  } else f.srcdoc = run ? raw() : protectedSource(raw(), !offline)
  $('showName').textContent = i < 0 ? 'Interactive preview' : name
  $('screen').replaceChildren(f)
  $('transport').hidden = i < 0
  $('runScripts').hidden = i >= 0
  $('runScripts').textContent = run ? 'Stop scripts' : 'Run scripts'
  $('runScripts').onclick = () => preview(-1, !run)
  $('talk').hidden = i < 0 || !slides[i]?.getAttribute('data-notes')
  $('talkText').textContent = slides[i]?.getAttribute('data-notes') || ''
  $('talkText').hidden = $('talk').hidden || !$('talk').classList.contains('active')
  $('counter').textContent = i + 1 + ' / ' + slides.length
  $('back').disabled = i === 0
  $('forward').disabled = i === slides.length - 1
  if (!show.open) show.showModal()
  $('exit').focus()
  sizeScreen()
}
show.onclose = () => {
  if (document.fullscreenElement) document.exitFullscreen()
  $('screen').replaceChildren()
}
function present() {
  if (changedCode) {
    focusAfterLoad = () => preview(index)
    applyCode()
  } else preview(index)
}
let startX
$('screen').onpointerdown = (e) => {
  startX = e.clientX
}
$('screen').onpointerup = (e) => {
  if (startX != null && Math.abs(startX - e.clientX) > 45) advance(startX > e.clientX ? 1 : -1)
  startX = null
}
function advance(n) {
  if (showing < 0) return
  const next = showing + n
  if (next >= 0 && next < slides.length) preview(next)
}
function onKey(e) {
  if (e.isComposing) return
  const k = e.key.toLowerCase(),
    mod = e.ctrlKey || e.metaKey
  const doIt = (fn) => {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }
  if (show.open) {
    if (['arrowright', 'arrowdown', ' '].includes(k)) doIt(() => advance(1))
    if (['arrowleft', 'arrowup'].includes(k)) doIt(() => advance(-1))
    return
  }
  if (menu.open || modal.open) return
  if (mod && k === 's') return doIt(() => save(e.shiftKey ? 'as' : 'save'))
  if (mod && k === 'enter' && view !== 'visual') return doIt(applyCode)
  if (editing) {
    if (k === 'escape') doIt(() => editing.el.blur())
    return
  }
  if (e.target.closest?.('input,textarea,select,[contenteditable=true],.cm-editor')) return
  if (mod) {
    if (k === 'o') doIt(openFile)
    if (k === 'n') doIt(newDoc)
    if (k === 'd' && selected) doIt(() => change('duplicate'))
    if (k === 'z' || k === 'y') doIt(() => undoBy(k === 'y' || e.shiftKey ? 1 : -1))
    return
  }
  if (k === '?') return doIt(help)
  if (k === 'escape') {
    closePanels()
    body.classList.remove('focus')
    select(null)
    return
  }
  if (!ready || view === 'code' || changedCode) return
  if (['v', 'm', 't'].includes(k)) doIt(() => setMode({ v: 'select', m: 'move', t: 'text' }[k]))
  if (k === 'i') doIt(() => insertMenu($('insert')))
  if (k === 'p') doIt(present)
  if (k === 'f') doIt(() => $('focus').click())
  if (k === 'delete' || k === 'backspace') {
    if (selected) doIt(() => change('delete'))
    return
  }
  const direction = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]
  if (direction)
    doIt(() => {
      if (!selected) return go(index + direction[0] + direction[1])
      const [x, y] = translate(selected),
        amount = e.shiftKey ? 10 : 1
      move(selected, x + direction[0] * amount, y + direction[1] * amount)
      commit(clean(), 'nudge:' + paths(selected))
      inspect()
    })
}
function adjustZoom(dir) {
  const values = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]
  const target =
    dir > 0
      ? (values.find((n) => n > scale + 0.001) ?? 2)
      : (values.reverse().find((n) => n < scale - 0.001) ?? 0.25)
  zoom = $('zoom').value = [...$('zoom').options].find((o) => Number(o.value) === target).value
  fit()
}
all('[data-view]').forEach((b) => (b.onclick = () => setView(b.dataset.view)))
all('[data-mode]').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)))
all('[data-left]').forEach(
  (b) =>
    (b.onclick = () => {
      side = b.dataset.left
      syncVisual()
      if (side === 'layers') layers()
    }),
)
all('[data-tab]').forEach(
  (b) =>
    (b.onclick = () => {
      tab = b.dataset.tab
      if (tab === 'design' && !selected) select(active())
      else {
        syncVisual()
        inspect()
      }
    }),
)
for (const [id, fn] of Object.entries({
  project: projectMenu,
  rename,
  cloud: share,
  present,
  export: exportsMenu,
  new: newDoc,
  'open-file': openFile,
  history: versions,
  help,
  railBtn: () => panel(true),
  inspBtn: () => panel(false),
  shade: closePanels,
  undo: () => undoBy(-1),
  redo: () => undoBy(1),
  previous: () => go(index - 1),
  next: () => go(index + 1),
  add: () => (side === 'slides' ? addSlide() : insertMenu($('add'))),
  inspectMenu: () => actions($('inspectMenu')),
  insert: () => insertMenu($('insert')),
  minus: () => adjustZoom(-1),
  plus: () => adjustZoom(1),
  focus: () => {
    closePanels()
    body.classList.toggle('focus')
    syncVisual()
  },
  notes: () =>
    editValue(
      'Speaker notes',
      active().getAttribute('data-notes') || '',
      (v) => {
        if (v) active().setAttribute('data-notes', v)
        else active().removeAttribute('data-notes')
        commit()
        toast('Notes are included in your HTML')
      },
      true,
    ),
  apply: applyCode,
  find: () => openSearchPanel(cm),
  run: () => preview(-1, true),
  exit: () => show.close(),
  back: () => advance(-1),
  forward: () => advance(1),
  talk: () => {
    $('talkText').hidden = !$('talk').classList.toggle('active')
  },
  full: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      $('full').hidden = true
    }
  },
  recover: () => {
    const d = stagedDraft
    replaceProject(() => {
      stagedDraft = null
      $('recovery').hidden = true
      stripLink()
      setDocument(d.html, d.name, {
        id: d.id,
        index: d.index,
        preset: d.preset,
        pageMode: d.pageMode,
        dirty: true,
      })
    })
  },
  discard: () => {
    stagedDraft = null
    clearDraft()
    $('recovery').hidden = true
    if (dirty) stash()
  },
}))
  setClick(id, fn)
$('preset').onchange = (e) => {
  preset = e.target.value
  fit()
  updateBox()
}
$('zoom').onchange = (e) => {
  zoom = e.target.value
  fit()
}
$('file-input').onchange = (e) => {
  readFile(e.target.files[0])
  e.target.value = ''
}
window.addEventListener('keydown', onKey, true)
window.addEventListener('dragover', (e) => {
  if (e.dataTransfer.types.includes('Files')) {
    e.preventDefault()
    $('drop').hidden = false
  }
})
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('drop').hidden = true
})
window.addEventListener('drop', (e) => {
  if (!e.dataTransfer.files.length) return
  e.preventDefault()
  $('drop').hidden = true
  if (!modal.open && !show.open) readFile(e.dataTransfer.files[0])
})
window.addEventListener('beforeunload', (e) => {
  finishText()
  stash()
  if (dirty) {
    e.preventDefault()
    e.returnValue = true
  }
})
window.addEventListener('pagehide', stash)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stash()
})
window.addEventListener('hashchange', openLink)
try {
  const d = JSON.parse(sessionStorage.getItem(DRAFT))
  if (typeof d?.html === 'string' && typeof d.name === 'string') {
    stagedDraft = d
    $('recovery').hidden = false
  }
} catch {}
setDocument(template('alpine', photos), 'Alpine Journal.html', { example: true })
openLink()

// Drag a selection handle to scale text or change the size of an image or box.
all('#box b').forEach((knob, corner) => {
  knob.onpointerdown = (e) => {
    if (!selected || e.button !== 0 || editing) return
    e.preventDefault()
    e.stopPropagation()
    const el = selected,
      r = el.getBoundingClientRect(),
      cs = getStyle(el)
    const font = parseFloat(cs.fontSize),
      isText = el.matches('h1,h2,h3,h4,h5,h6,p,span,a,b,em,strong,small,li,label,blockquote')
    const old = el.getAttribute('style'),
      x = e.clientX,
      y = e.clientY
    const dx = corner % 2 ? 1 : -1,
      dy = corner >= 2 ? 1 : -1
    const startW = parseFloat(cs.width) || r.width,
      startH = parseFloat(cs.height) || r.height
    knob.setPointerCapture(e.pointerId)
    knob.onpointermove = (ev) => {
      const w = Math.max(8, startW + ((ev.clientX - x) / scale) * dx)
      const h = Math.max(8, startH + ((ev.clientY - y) / scale) * dy)
      if (isText) {
        const f = Math.abs(w - startW) > Math.abs(h - startH) ? w / startW : h / startH
        el.style.fontSize = Math.max(6, Math.min(800, Math.round(font * f))) + 'px'
      } else {
        el.style.width = Math.round(w) + 'px'
        el.style.height = el.matches('img,video') && !ev.shiftKey ? 'auto' : Math.round(h) + 'px'
      }
      updateBox()
    }
    knob.onlostpointercapture = () => {
      knob.onpointermove = null
      knob.onlostpointercapture = null
      knob.onpointercancel = null
      commit()
      inspect()
      updateBox()
    }
    knob.onpointercancel = () => {
      if (old === null) el.removeAttribute('style')
      else el.setAttribute('style', old)
    }
  }
})
function slideshow() {
  if (changedCode) {
    focusAfterLoad = slideshow
    applyCode()
    return
  }
  if (!ready) return
  if (
    slides.length * source.length > 120000000 &&
    !confirm('Building this large slideshow may use substantial memory. Continue?')
  )
    return
  const pages = slides.map((_, i) => smallSource(i))
  // Escape the entire JSON value before putting any author text in the wrapper.
  const payload = JSON.stringify(pages).replace(/</g, '\\u003c')
  const [width, height] = shape()
  const file = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>${esc(name)}</title>
<style>*{box-sizing:border-box}body{background:#101114;color:#fff;margin:0;display:grid;place-items:center;height:100dvh;font:14px system-ui;overflow:hidden}iframe{border:0;pointer-events:none;background:white;width:min(100vw,calc(100dvh * ${width / height}));aspect-ratio:${width}/${height}}nav{position:fixed;bottom:8px;display:flex;align-items:center;gap:12px;background:#121318db;border-radius:10px;padding:5px;left:50%;transform:translateX(-50%);transition:opacity .15s}button{border:none;border-radius:6px;color:white;background:#33353c;font:inherit;cursor:pointer;width:38px;height:34px}button:disabled{opacity:.4}nav.hide:not(:hover):not(:focus-within){opacity:0}</style></head>
<body><iframe sandbox="" title="Current slide" tabindex="-1"></iframe><nav><button aria-label="Previous">←</button><span></span><button aria-label="Next">→</button><button aria-label="Fullscreen">⛶</button></nav>
<script>
const pages=${payload},[prev,next,full]=document.querySelectorAll('button'),nav=document.querySelector('nav');let i=0,timer,x;
function controls(){nav.className='';clearTimeout(timer);timer=setTimeout(()=>nav.className='hide',2200)}
function go(to){i=Math.max(0,Math.min(to,pages.length-1));document.querySelector('iframe').srcdoc=pages[i];document.querySelector('span').textContent=(i+1)+' / '+pages.length;prev.disabled=i===0;next.disabled=i===pages.length-1;controls()}
prev.onclick=()=>go(i-1);next.onclick=()=>go(i+1);full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();if(!document.fullscreenEnabled)full.hidden=true;
onkeydown=e=>{if(['ArrowRight','ArrowDown',' '].includes(e.key)){e.preventDefault();go(i+1)}else if(['ArrowLeft','ArrowUp'].includes(e.key))go(i-1);else if(e.key==='Home')go(0);else if(e.key==='End')go(pages.length-1)};
onpointermove=controls;onpointerdown=e=>{x=e.clientX;controls()};onpointerup=e=>{if(Math.abs(e.clientX-x)>45)go(i+(x>e.clientX?1:-1))};go(0)
</script></body></html>`
  download(name.replace(/\.html?$/i, '') + ' - Slides.html', file)
  toast('Presentation download started')
}
