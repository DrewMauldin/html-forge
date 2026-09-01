# Contributing to HTML Forge

Thanks for helping improve HTML Forge. The project deliberately optimizes for a powerful, simple, single-file editor.

## Before proposing a feature

Please check [`SPEC.md`](SPEC.md). A change should strengthen the core workflow—open, navigate, edit, inspect, undo, and save—without turning HTML Forge into a general site builder or adding a production dependency.

## Local workflow

```bash
npm ci --ignore-scripts
npm test
```

Use Node.js 22 or newer and Google Chrome. The app itself needs no install or build step.

## Pull requests

- Keep changes focused and explain the user problem they solve.
- Add or update a Playwright test for changed behavior.
- Preserve the single self-contained `index.html` production artifact.
- Do not add analytics, accounts, uploads, remote persistence, runtime packages, or script execution in the editable iframe.
- Verify keyboard access and 320, 768, 1024, and 1440 px layouts for interface changes.
- Run `npm test`, `npm audit`, and `git diff --check` before submitting.
- Include before/after screenshots for visible changes.

Security reports should follow [`SECURITY.md`](SECURITY.md), not a public issue.
