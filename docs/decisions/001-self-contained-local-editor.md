# ADR-001: Keep HTML Forge self-contained and local-first

## Status

Accepted

## Date

2026-09-01

## Context

HTML Forge edits existing HTML slide decks. Its main promise is that a person can open a file, make a focused visual change, and keep ordinary HTML as the result without creating an account or adopting a toolchain.

The editor must inspect a document's DOM while preventing that document's scripts from controlling the editor. It must also remain simple to download, inspect, host, and use offline.

## Decision

Ship the production application as one self-contained `index.html` using vanilla HTML, CSS, and JavaScript.

Render the working document in a same-origin sandbox without script permission so the editor can inspect and change its DOM. Execute scripts only after an explicit Run action in a separate sandbox that permits scripts but withholds same-origin access.

Keep persistence local: a file handle when the browser supports it, clean download otherwise, and size-limited tab recovery in `sessionStorage`.

## Alternatives considered

### Framework and build pipeline

This could improve component organization, but it would add a build artifact, dependency lifecycle, and a gap between editable source and the downloadable app. The current interface is substantial but remains cohesive around one editor state, so the portability benefit is more valuable.

### Sanitizing imported HTML

Sanitization would reduce functionality and could silently change legitimate decks. HTML Forge instead preserves source and uses capability isolation. The interface clearly distinguishes non-executing editing from deliberate script execution.

### Cloud document storage

Cloud storage would enable sharing, but it would require accounts, a backend, data retention policy, and a much larger trust boundary. It conflicts with the product's private-by-default purpose.

## Consequences

- The production app has no runtime dependencies, backend, build step, or analytics.
- Anyone can save and open the complete tool as a local file.
- `index.html` is larger than a typical component file; tests and named functions provide the maintenance boundary.
- HTML Forge isolates rather than sanitizes loaded documents, so remote references remain capable of making browser requests.
- Direct save varies by browser; download remains the portable fallback.
