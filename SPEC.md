# HTML Forge 2.0 acceptance criteria

| Area | Expected behaviour |
| --- | --- |
| Portable app | A saved index.html opens with no network and all four templates are available. |
| Import | Open or drop a non-empty HTML file up to 10 MiB. Refuse unsupported files. Keep remote assets blocked by default. |
| Navigation | Explicit slides take priority over sections. The body is the fallback. A document can also be edited as a full page. |
| Visual editing | Select, edit, restyle, move, resize, insert, duplicate, reorder and remove content. Keep editor overlays out of source. |
| Source | Highlight HTML, fold embedded assets and include pending edits in saves. Pause visual edits while source is pending. |
| Recovery | Undo and redo material edits. Offer tab recovery where storage permits. Provide local snapshots and restore as a copy. |
| Export | Preserve document scripts in HTML. Offer a separate navigable slideshow for static content. |
| Privacy | No automatic document upload. Require explicit interactive preview for project scripts. |
| Sharing | Encrypt before upload. Separate read and edit permissions. Reject stale writes and expired links. Allow deletion with a current edit link. |
| Delivery | Commit the built file and source. Run browser tests and verify the live app and backend separately. |

See [the operating guide](README.md) for user instructions and [the security model](SECURITY.md) for limits.
