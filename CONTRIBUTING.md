# Contributing

Keep the single-file editor portable. Work in `src/` and rebuild `index.html` with `npm run build`. See the [README](README.md) for setup.

- Add focused Playwright coverage with synthetic HTML. Use separate live checks for the cloud service.
- Check the offline file, 320 px phone layout, desktop layout, undo, recovery and exported HTML.
- Run `npm test`, `npm audit` and `git diff --check`. Commit the rebuilt file with the sources.
- Keep local editing independent of cloud availability. Require a deliberate user action before uploading a document or running scripts.
- Treat imported content and remote documents as untrusted. Keep backend credentials outside the repository and the HTML.
- Document API and database changes, expiry, migration order, tests and rollback.

Use the [security reporting process](SECURITY.md) for private issues.
