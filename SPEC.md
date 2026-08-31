# HTML Forge product specification

## Objective

Turn the complete original `htmlforge.html` into a polished, dependable tool for people who already have an HTML slide deck and want to change its words, styles, ordering, and layout without setting up a development environment.

HTML Forge is a small precision tool, not a full website builder. A first-time user must be able to open a deck, understand the interface, make a change, undo it, and save a clean HTML file without an account or upload.

## Capability map

| Module | Responsibility | Depends on |
|---|---|---|
| `editor` | Rebuild the self-contained, local-first visual editor around HTML slide decks | None |
| `public-release` | Public GitHub repository, documentation, Cloudflare Pages deployment, and `htmlforge.drewsdigest.com` | `editor` |
| `portfolio-link` | Add an accurate HTML Forge entry to the protected Drew's Digest catalogue | `public-release` |

Build order: `editor` -> `public-release` -> `portfolio-link`.

## Product position

**HTML Forge is a private-by-default visual editor for HTML slide decks. Open a file, edit it in the browser, and save a clean copy.**

The name is established but not globally unique. Public copy must use a descriptive subtitle and must not claim the name is unique.

## Core experience

1. Open or drop an `.html` file. HTML Forge itself does not upload the file.
2. Detect common slide structures such as `[data-slide]`, `.slide`, and top-level `<section>` elements.
3. Show a compact slide navigator with slide number and a useful title derived from each slide's heading.
4. Select an element, edit text in place, adjust the most useful visual properties, duplicate/delete/reorder it, or nudge it with the keyboard.
5. Fit the current slide to the workspace, zoom it, and switch between 16:9, 4:3, and page-sized previews without modifying source dimensions.
6. Use Preview, Split, or Code views. Code edits become visibly dirty and cannot be silently omitted from Save.
7. Undo and redo material edits, recover an unsaved session draft after an accidental reload, and discard recovery data explicitly.
8. Save back to the chosen file where supported, or download a clean copy everywhere else.
9. Run the deck's own scripts only in an explicitly entered isolated preview. Scripts must not share the editor's origin or gain access to the parent editor.

## Interface direction

- Keep the warm charcoal and forge-amber identity, improve text contrast, and reduce decorative glow.
- Organise the toolbar around File, Edit, and View.
- Keep the canvas central, with a narrow slide rail and an inspector that becomes a drawer on smaller screens.
- Preserve explicit Select, Text, and Move modes and make the active mode unmistakable.
- Use system fonts so the app works offline and does not contact Google Fonts.
- Use semantic buttons, visible focus, labelled controls, native modal dialogs, status announcements, and reduced-motion support.
- At 320 px the shell must not overflow or overlap. Slide editing remains desktop-first, but opening, code editing, help, and saving stay reachable.

## Inspector scope

- Content: plain text for simple elements and in-place editing for nested content.
- Typography: size, weight, line height, alignment, and text colour.
- Surface: fill colour, opacity, and border radius.
- Spacing: padding and a non-destructive X/Y transform offset.
- Structure: ID, classes, duplicate, delete, and move earlier/later.

Not included in V1: a full CSS rule editor, animation timeline, component system, asset library, or arbitrary drag-resize handles.

## Safety and privacy

- Scripts are off during editing.
- Interactive script preview uses an opaque sandbox and is not editable at the same time.
- HTML Forge has no analytics, account, server-side persistence, or runtime dependency.
- The interface must state that a loaded document may request resources referenced by that document.
- Saved files must not contain editor classes, injected styles, `contenteditable` attributes, recovery metadata, or inspector state.

## Technical boundary

- Vanilla HTML, CSS, and JavaScript.
- `index.html` remains a complete, self-contained app that can be downloaded and opened directly.
- No framework, bundler, database, backend, CDN dependency, or production package install.
- Development-only browser tests are allowed.
- The original pCloud file remains untouched as the historical source.

## Commands

```bash
open index.html
python3 -m http.server 4173
npm ci --ignore-scripts
npm test
```

## Boundaries

Always:

- Keep user files local to the browser.
- Preserve a clean, readable exported document.
- Run static tests, browser workflows, keyboard checks, and responsive checks before release.
- Keep public claims accurate to verified behaviour.

Ask first:

- Add a runtime dependency, backend, analytics, cloud storage, collaboration, or account system.
- Change the product name or licence.
- Add a feature that turns HTML Forge into a general website builder.

Never:

- Upload a user's HTML or assets.
- Execute document scripts in the editable same-origin frame.
- Store secrets or personal slide content in tests, Git, telemetry, or long-term memory.
- Publish from an unreviewed or dirty source tree.

## Success criteria

- Original workflows remain available: open/drop, select, inline text edit, move/nudge, inspect, code edit, undo/redo, and save/save-as.
- A synthetic multi-slide deck can be navigated, edited, reordered, saved, reopened, and compared without editor artefacts.
- Unsaved source edits are never silently lost or excluded from Save.
- Interactive document scripts cannot access or mutate the editor parent.
- No app-owned network request is required after initial page load.
- Keyboard-only use covers file open, modes, views, slide navigation, inspector, undo/redo, help, and save.
- The interface is usable without horizontal page overflow at 320, 768, 1024, and 1440 px.
- Automated tests pass and the browser console has no errors in core workflows.
- The public repository includes a detailed README, MIT licence, screenshots, privacy and safety notes, architecture, limitations, contribution guidance, and verified local-run instructions.
- `https://htmlforge.drewsdigest.com` resolves with valid TLS and serves the reviewed repository version.
- The protected Drew's Digest homepage links to both the live tool and GitHub repository, with catalogue counts and validators updated.
- Source, GitHub, Cloudflare deployment, DNS/TLS, and live browser behaviour are verified as separate release gates.

## Explicitly out of scope for V1

- PowerPoint, Keynote, or PDF import/export.
- Cloud sync, accounts, collaboration, comments, or sharing.
- AI-generated slide content.
- A complete CSS IDE, design-system engine, or website builder.
- Image uploading or asset hosting.
