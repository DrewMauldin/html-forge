# HTML Forge

[Open HTML Forge](https://htmlforge.drewsdigest.com/) · [Download the single HTML file](https://github.com/DrewMauldin/html-forge/raw/refs/heads/main/index.html) · [Security model](SECURITY.md) · [Contributing](CONTRIBUTING.md)

HTML Forge is a visual editor for HTML slide decks and web pages. Open a file, change the text and layout, then download clean HTML. You can also export a keyboard-controlled presentation or save an encrypted copy for another device. The editor runs without an account.

![HTML Forge editing an Alpine Journal slide with live thumbnails, a visual canvas and a typography inspector](docs/screenshots/editor.png)

## Start in a minute

1. Open the [hosted editor](https://htmlforge.drewsdigest.com/) or download [index.html](index.html) and open it in a modern browser.
2. Try the five-slide **Alpine Journal** example. Double-click the heading to change it, then drag a corner to change the font size.
3. Choose **Open HTML** or drop your own `.html` or `.htm` file onto the editor. Use the top-left menu for new projects, local versions and file actions.
4. Choose **Export → Download HTML** for editable HTML. Use **Download slideshow** for a presentation that opens on its own.
5. For another device, choose **Share → Save to cloud**. Keep the private edit link. Send the view link if someone only needs to see the document.

The editor, fonts, icons, photo assets, code editor, templates and client logic are packed into one HTML file. The same file includes the SQL and Edge Function source in inert text blocks. The database and API run separately on Supabase. The browser does not need a server credential. Local editing and file export work offline.

## Choosing a starting point

| Starting point | Use it for |
| --- | --- |
| Alpine Journal | A photo essay with cover, split layout, figures, full-bleed image and closing slide |
| Project brief | A three-slide problem, baseline and decision narrative with illustrative figures |
| Blank slide | A single heading on a clean canvas |
| HTML page | A scrolling document without slide isolation |
| Open HTML | An existing web page or presentation up to 10 MiB |

### Slide detection

Explicit `[data-slide]` and `.slide` elements take priority. If neither is present, the editor looks for top-level `section` elements. Nested matches are kept inside their outer slide. With no matches, the whole body becomes the canvas. For an ordinary website with several sections, choose **Page → Editing mode → Full page** to see it together.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Project review</title>
  <style>
    body { margin: 0; font-family: system-ui, sans-serif; }
    .slide { box-sizing: border-box; min-height: 100vh; padding: 7vw; }
    h1, h2 { font-size: 6vw; }
  </style>
</head>
<body>
  <section class="slide" data-title="Opening">
    <h1>What changed?</h1>
    <p>Double-click this paragraph to edit it.</p>
  </section>
  <section class="slide" data-title="Next decision">
    <h2>What should we try next?</h2>
  </section>
</body>
</html>
```

### Working on the canvas

- **Slides** shows live thumbnails. Click a thumbnail to navigate, drag to reorder within the same parent, or open its menu to rename, duplicate, move or remove it. Use **+** to add a title slide, quote, empty slide or duplicate.
- **Layers** lists elements in the active slide. Use it for overlapping objects, backgrounds and elements that are hard to click.
- **Select** picks an element. **Text** edits words in place. **Move** changes the visual offset without moving siblings. The selection handles scale text or change box dimensions. Images keep their intrinsic aspect ratio while resizing unless you hold Shift.
- **Insert** adds a heading, paragraph, local image, link, shape, divider or list. Image uploads accept PNG, JPEG, WebP and GIF up to 6 MiB. Image data is embedded in the document.
- **Design** changes content, text style, alignment, colour, opacity, dimensions, padding, radius, offsets, positioning and HTML attributes. Inspect a link or image for its specific fields.
- **Page** edits the document title and slide name, changes document mode, and controls external resource loading. Slides can carry presenter notes in the `data-notes` attribute. Notes travel with the file.
- Choose a **16:9**, **4:3**, **Page**, **Tablet** or **Phone** viewport. Fit scales the canvas to available space. Fixed zoom levels allow closer inspection. These settings do not rewrite page CSS.
- Use **Present** to step through slides with arrows, swipe or fullscreen. The notes control is available on slides with notes. Displayed notes can be seen by the audience on a shared screen.
- On phones, the sidebars open as drawers from the left and right panel buttons. [See the mobile layout](docs/screenshots/mobile.png).

### Visual, Split and Code

The source pane uses CodeMirror with HTML highlighting, indentation, line numbers, folding, search and replace. Embedded Base64 assets are shown as short `forge-asset://` references. Keep these references intact. The editor expands them when it saves, copies or applies your code.

Use **Apply source** to render pending source. Returning to **Visual** applies edits too. While source edits are pending, visual changes are paused to avoid overwriting either version. Direct HTML export includes pending source. Source changes can alter slide detection, so check the slide list after applying structural edits.

## Save, recover and share

| Action | Destination | What to expect |
| --- | --- | --- |
| Save | Original file with an active browser file handle, otherwise a download | Saves the current HTML, including pending source edits |
| Save as | New file picker where available, otherwise a download | Creates another local file |
| Download HTML | Downloads | Editable HTML with the document's own scripts and resource references |
| Download slideshow | Downloads | Standalone player with snapshots, arrow keys, touch navigation and fullscreen. Project scripts are omitted |
| Copy HTML | Clipboard | Current source with folded assets expanded |
| History → Save current version | IndexedDB in this browser | Up to 25 manual snapshots across projects. Restore opens a separate local copy |
| Recover draft | Session storage in the same tab | Best-effort recovery after reload, subject to browser storage limits |
| Save to cloud | Supabase | Explicit encrypted save with separate view and edit links |

**Keep an HTML export for long-term storage.** Clearing site data can remove local history. Closing a tab can remove a session draft. Browser recovery has limited space and may be unavailable for large decks, private browsing or restricted storage. A cloud save does not overwrite your original local file. Local edits do not automatically update the cloud revision.

### Cloud link behaviour

The browser creates an independent random document ID, read token, edit token and encryption key. It encrypts the filename, HTML and view settings using Web Crypto AES-GCM with a fresh IV for each save. Links carry the key in the URL fragment. The API receives the appropriate access tokens and encrypted content. The database stores token hashes and ciphertext.

- **View link** opens the last saved revision. A viewer can read the HTML, download it, modify a local copy or make a separate cloud copy. The view link cannot update or delete the original.
- **Private edit link** can read, update and delete the cloud document. Keep it in a safe place. There is no account or link recovery service.
- **Update cloud copy** saves a new revision. If someone else saved first, the server rejects the stale write. Save a separate copy or download your work before reopening the latest link.
- **Delete cloud copy** invalidates both links. Other people's downloads and local snapshots are independent.
- Cloud links expire **30 days after the latest successful cloud save**. Reads do not renew the expiry. The server refuses expired reads immediately. Subsequent writes clean up expired records.
- The API accepts up to 4,200,000 Base64 characters per encrypted payload, about 3 MB before encoding. Oversize documents can still be exported locally. The deployment also limits total stored data, document count and hourly requests.

Anyone holding a link has its permissions. Avoid sending an edit link in a public channel. Browser history, clipboard synchronisation and extensions can retain links. Review [SECURITY.md](SECURITY.md) before working with sensitive documents.

## Keyboard controls

| Keys | Action |
| --- | --- |
| V / T / M | Select, edit text or move |
| I / F / P | Insert, focus the canvas or present |
| Arrow keys | Move a selected element 1 px or navigate slides with nothing selected |
| Shift + arrows | Nudge 10 px |
| Delete or Backspace | Remove the selected element |
| Cmd or Ctrl + D | Duplicate the selected element |
| Cmd or Ctrl + S | Save |
| Cmd or Ctrl + Shift + S | Save as |
| Cmd or Ctrl + Z | Undo |
| Cmd or Ctrl + Shift + Z / Ctrl + Y | Redo |
| Cmd or Ctrl + Enter | Apply pending source |
| Cmd or Ctrl + F | Search inside the code editor while it has focus |
| Escape / ? | Clear selection or close a dialog / open help |

Browser and operating system shortcuts can take priority. File, export and help controls remain available in the UI.

## Development

Use Node.js 22 or later, npm, Python 3 and Chrome. The generated file is committed, so opening it requires no installation.

```bash
git clone https://github.com/DrewMauldin/html-forge.git
cd html-forge
npm ci --ignore-scripts
npm run build
npm run serve
```

Open [localhost on port 4173](http://127.0.0.1:4173/). Rebuild after editing the sources. Do not hand-edit the generated bundle.

| Path | Purpose |
| --- | --- |
| [index.html](index.html) | Complete downloadable editor |
| [src/shell.html](src/shell.html) and [src/ui.css](src/ui.css) | Editor structure and responsive layout |
| [src/app.js](src/app.js) | Document state, selection, slide tools, inspector, code view, local history, player and export |
| [src/templates.js](src/templates.js) and [src/assets](src/assets) | Example documents and embedded AI-generated alpine imagery |
| [src/cloud.js](src/cloud.js) | Encryption, private links, revision handling and network client |
| [build.mjs](build.mjs) | Bundles JavaScript, CSS, fonts, icons, images, licences and backend source |
| [supabase/migrations](supabase/migrations) | Private schema, access controls, quotas and revision checks |
| [supabase/functions/htmlforge/index.ts](supabase/functions/htmlforge/index.ts) | API request validation, token hashing and database calls |
| [tests](tests) | Browser regression tests and opt-in live API checks |
| [_headers](_headers) | Cloudflare Pages response headers |

### Verification

```bash
npm run build
npm test
npm audit
git diff --check
```

The default suite opens synthetic fixtures and the demo. It covers import, clean export, scripting boundaries, blocked remote resources, history, gestures, source changes, responsive layouts and offline slideshow playback. GitHub Actions rebuilds the bundle, checks that it matches the committed file and runs Playwright in Chromium. For a local environment without installed Chrome, install Chromium with `npx playwright install chromium` and run `CI=1 npm test`.

The two integration checks below contact a real service. Point them at a deployment you control. Each creates and deletes a temporary synthetic document. The sharing test launches three browsers and checks that a viewer cannot overwrite a document and that a stale editor receives a conflict.

```bash
FORGE_API=https://YOUR_PROJECT.supabase.co/functions/v1/htmlforge npm run test:cloud
FORGE_SITE=https://YOUR_SITE npm run test:sharing
```

### Backend setup for a separate deployment

1. Create or select a Supabase project you administer. Review the migration for naming collisions. Apply [the SQL migration](supabase/migrations/20261228003000_htmlforge.sql) once through the SQL editor or your normal migration process.
2. In [the Edge Function](supabase/functions/htmlforge/index.ts), replace the allowed browser origins and preview hostname pattern with your own. Remove local file and local development origins if those clients should not be supported.
3. Deploy the function as `htmlforge`. The included [function config](supabase/config.toml) disables gateway JWT validation for this endpoint because document permissions are checked inside the handler and database. Creating a new document is public and bounded. The function uses the platform-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` server variables. Never add the latter to browser code.
4. Replace the canonical share URL in `src/cloud.js`, the URL guard in `src/app.js`, the production test origin in `tests/cloud-smoke.mjs` and the metadata in `src/shell.html`, `robots.txt` and `sitemap.xml`. Set your public function endpoint in `build.mjs` or provide `FORGE_API` every time you build, including in CI.
5. Rebuild, run both integration checks and confirm the browser cannot access the tables directly. Review capacity and abuse protection before a wide rollout.

```bash
supabase functions deploy htmlforge --project-ref YOUR_PROJECT
FORGE_API=https://YOUR_PROJECT.supabase.co/functions/v1/htmlforge npm run build
```

### Cloudflare Pages and rollback

Production uses the GitHub-connected **html-forge** Pages project and the existing custom domain **htmlforge.drewsdigest.com**. Pages serves the committed static editor. Supabase deploys independently. Pushing browser changes does not apply a database migration.

For a separate Pages project, use the `main` branch and serve the committed build. A minimal static deployment needs `index.html`, `_headers`, the favicon, web manifest, social image, sitemap and robots file. Configure the custom domain in Pages and check HTTPS, served file hash and a full save, load and delete cycle. The API allowlist must recognise the site.

If a release breaks editing, restore the previous Pages deployment or revert the release commit and push the revert. Keep the backend available for existing links. Roll back an API change by redeploying the last compatible function. Back up records before any database change. Removing the schema destroys cloud documents.

## Boundaries and credits

- HTML is the working format. PowerPoint and Keynote import, live co-editing and account-based storage are outside this release.
- The editor preserves scripts for HTML export. **Run HTML** executes them only inside a separate sandbox. That preview may contact remote services. Use it only for trusted files.
- Visual editing serialises the browser DOM. Formatting, inferred markup and refresh directives can change. Script-built layouts and deeply nested frameworks may require source editing. Relative URLs are preserved, but their sibling files are not packaged.
- The presentation export is designed for static slides. It omits project scripts, nested frames, audio and video. Keep the editable HTML for the original behaviour.
- The Alpine Journal images were generated for this demo. The itinerary, figures and project brief are illustrative.
- Uses [CodeMirror](https://codemirror.net/), [Lucide](https://lucide.dev/), [Inter](https://rsms.me/inter/) and [esbuild](https://esbuild.github.io/). Redistribution notices are embedded in the generated file.

[MIT licence](LICENSE) · Drew Mauldin
