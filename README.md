# HTML Forge

**A private-by-default visual editor for HTML slide decks.** Open a file, edit it in your browser, and save a clean copy.

[Use HTML Forge](https://htmlforge.drewsdigest.com) · [Read the security model](SECURITY.md) · [See the product specification](SPEC.md)

![HTML Forge editing an HTML slide deck](docs/screenshots/editor.png)

HTML Forge is for the useful middle ground between changing markup by hand and adopting a full presentation platform. It gives an existing HTML deck a focused slide navigator, direct text editing, visual controls, source access, undo/redo, and clean export—without an account, upload, backend, framework, or build step.

## Why it exists

HTML presentations are wonderfully portable until a small visual change means reopening a code editor, finding the right element, and remembering which CSS property controls it. HTML Forge keeps the HTML as the source of truth while making common changes fast and approachable.

It is intentionally a small precision tool, not a general website builder.

## What it can do

- Open or drop a local `.html` or `.htm` file up to 10 MB.
- Detect slides written as `[data-slide]`, `.slide`, or top-level `<section>` elements.
- Navigate slides using titles derived from `data-title` or their first heading.
- Select elements and edit simple text in place or through the inspector.
- Change typography, colour, fill, opacity, radius, padding, and X/Y offset.
- Move, nudge, duplicate, delete, and reorder elements.
- Switch among visual, split, and source views.
- Preview 16:9, 4:3, or page-shaped canvases at fit or fixed zoom levels.
- Undo and redo material changes.
- Recover an unsaved draft after an accidental reload in the same tab.
- Save directly where the File System Access API is available, with clean-download fallback elsewhere.
- Run a deck's scripts only in a separate opaque sandbox.

## Privacy by design

HTML Forge has no analytics, account, backend, cloud persistence, or production dependency. The app does not upload your document. Draft recovery uses `sessionStorage`, is limited to 2 MB, and disappears when that tab session ends or you save/discard it.

A document can still reference remote fonts, images, stylesheets, frames, or scripts. Your browser may request those resources from their original hosts. Use trusted documents and inspect unfamiliar source before running its interactive preview.

## Quick start

The production app is the single file [`index.html`](index.html). You can download it and open it directly, or serve the directory locally:

```bash
python3 -m http.server 4173
```

Then open `http://127.0.0.1:4173`.

No installation is required to use HTML Forge. Node.js is only needed to run the development tests.

## How to use it

1. Choose **Open file** or drop an HTML file onto the opening screen.
2. Pick a slide from the left rail.
3. Use **Select** to inspect an element, **Text** to edit on the canvas, or **Move** to drag it.
4. Use the right inspector for precise visual changes.
5. Choose **Split** or **Code** when you want the source.
6. Choose **Run** only when you deliberately want to execute the document's scripts.
7. Choose **Save**. Supported browsers can write back to the chosen file; other browsers download the clean HTML.

Keyboard shortcuts:

| Shortcut | Action |
|---|---|
| `⌘/Ctrl + S` | Save |
| `⌘/Ctrl + Z` | Undo |
| `⌘/Ctrl + Shift + Z` or `Ctrl + Y` | Redo |
| Arrow keys | Nudge the selected element by 1 px |
| Shift + Arrow keys | Nudge by 10 px |
| Escape | Clear selection or close a dialog |

## Supported slide markup

HTML Forge looks for common slide containers in this order:

```html
<section data-slide data-title="Opening">...</section>
<section class="slide">...</section>
<section>...</section>
```

Nested candidates are treated as content of their outer slide. If no candidate exists, the document body is treated as one editable page.

## Browser support

The core editor uses standard browser APIs and works in current Chromium, Firefox, and Safari releases. Direct file writing relies on the File System Access API and is not available everywhere; HTML Forge automatically falls back to downloading the edited file. The public site requires HTTPS for the fullest file-picker support.

## Development

Requirements: Node.js 22 or newer, npm, Python 3, and Google Chrome.

```bash
npm ci --ignore-scripts
npm test
```

| Command | Purpose |
|---|---|
| `npm run serve` | Serve the app at `http://127.0.0.1:4173` |
| `npm test` | Run the Playwright browser suite |
| `npm run test:headed` | Run the suite with a visible browser |
| `npm audit` | Check the development dependency graph for known advisories |

The browser suite covers the opening experience, slide detection, navigation, inline editing, inspector edits, drag movement, history, clean export, source edits, script isolation, draft recovery, canvas presets, responsive widths, console errors, and keyboard-accessible dialogs.

## Architecture

HTML Forge keeps one deliberate production boundary:

```text
index.html
├── semantic application shell and dialogs
├── responsive visual system
└── editor state and behavior
    ├── same-origin, script-disabled edit sandbox
    ├── opaque, script-enabled run sandbox
    ├── clean HTML serialization
    └── tab-scoped recovery
```

The single-file approach is a product feature: the app remains downloadable, inspectable, portable, and usable without a build tool. Development-only files provide tests, documentation, and hosting metadata; none are required at runtime.

The key decision and trade-offs are recorded in [`docs/decisions/001-self-contained-local-editor.md`](docs/decisions/001-self-contained-local-editor.md).

## Safety model

- Editing occurs in an iframe with `allow-same-origin` but without `allow-scripts`.
- Interactive execution occurs in a different iframe with `allow-scripts` but without `allow-same-origin`, giving the document an opaque origin and no access to the editor parent.
- The editable frame also withholds form submission, popups, downloads, and top-level navigation permissions.
- Export removes HTML Forge's injected style, reserved classes, `contenteditable`, and editor-only state.
- File inputs are restricted by extension/type and capped at 10 MB.
- Production response headers prevent the app itself from being framed and disable unneeded browser capabilities.

This is isolation, not sanitization. HTML Forge preserves the document you opened, including its markup and remote references. See [`SECURITY.md`](SECURITY.md) for the threat model and responsible reporting.

## Limitations

- HTML Forge edits HTML; it does not import or export PowerPoint, Keynote, or PDF.
- It does not attempt to understand every presentation framework.
- Complex nested markup is best edited in Text or Code view rather than the simple inspector text field.
- Existing transforms are preserved where practical, but drag/nudge operates through a pixel `translate()` offset.
- External assets are not bundled into the saved file.
- There is no cloud sync, collaboration, asset library, animation timeline, or AI generation.

## Project files

| Path | Purpose |
|---|---|
| [`index.html`](index.html) | Complete production app |
| [`SPEC.md`](SPEC.md) | Product scope and acceptance criteria |
| [`tests/editor.spec.mjs`](tests/editor.spec.mjs) | End-to-end browser behavior |
| [`test-fixtures/`](test-fixtures/) | Synthetic decks, including an adversarial script fixture |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Reproducible browser-test gate |
| [`_headers`](_headers) | Cloudflare Pages security headers |

## Contributing

Focused fixes and improvements are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request. HTML Forge values portability, predictable behavior, accessibility, and a small conceptual surface over feature count.

## Licence

[MIT](LICENSE) © 2026 Drew Mauldin.
