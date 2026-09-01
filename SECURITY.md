# Security policy

## Reporting a vulnerability

Please report suspected vulnerabilities privately through [GitHub's private vulnerability reporting for this repository](https://github.com/DrewMauldin/html-forge/security/advisories/new). Do not include private documents or secrets in a report. A minimal synthetic reproduction is preferred.

## Threat model

HTML Forge treats every opened HTML file as untrusted. The assets being protected are the editor application, the parent page's origin and state, and the user's ability to save an accurate document without editor artefacts.

Primary abuse cases:

- A document script tries to read or modify the editor parent.
- Event handlers execute while the document is being edited.
- A document tries to navigate the top page, submit a form, open a popup, or trigger a download.
- Editor-only classes or attributes leak into the saved file.
- A very large file exhausts browser memory.
- A remote reference in a document makes an unexpected network request.

Controls:

- The editable iframe has `sandbox="allow-same-origin"`; scripts and other active capabilities are withheld.
- The explicit interactive preview has `sandbox="allow-scripts"`; without `allow-same-origin`, its origin is opaque and cannot access the editor parent.
- Opening is limited to HTML file types and 10 MB.
- Tab recovery is limited to 2 MB and uses `sessionStorage`, not persistent cloud or local storage.
- Inspector-generated UI is static markup. Values originating in the loaded document are assigned through DOM properties such as `textContent` and `value`.
- Export clones the document and strips editor-injected nodes, reserved classes, and editing attributes.
- The hosted app has restrictive framing, MIME-sniffing, referrer, and browser capability headers.

## Important boundary

HTML Forge preserves HTML; it does not sanitize it. An unfamiliar document may reference third-party images, styles, fonts, frames, or scripts. Those references can contact their hosts. Interactive preview deliberately executes document scripts inside the opaque sandbox. Inspect unfamiliar source before choosing **Run**.

## Supported versions

Security fixes are applied to the latest release on the `main` branch.
